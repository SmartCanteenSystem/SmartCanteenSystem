import {reviews,reviewed,due} from "./reviews.js";
import {prep, demoQueueForecast} from "../src/prep.js";
import {orderStore} from "./orderStore.js";
import {demoReport} from "./sales.js";
import { campus, rate } from "./demoCampus.js";
import { service, validate } from "./demoService.js";
import { demoPickup } from "./demoPickup.js";
import { care } from "./demoCare.js";
import { demoCounter } from "./demoCounter.js";
import { kitchen } from "./fixtures.js";
import { demoCart } from "./demoCart.js";
import seed from "./seed.json" with { type: "json" };
import {authenticate,isStudent,restoreSession} from "./previewSession.js";
const key = "canteen-preview-v1";
export async function request(path, token, method = "GET", body, version) {
  if(path.includes("/reviews"))return reviews(path,token,method,body);
  if(path==="orders/feedback"||path==="admin/feedback"){
    const all=JSON.parse(localStorage.getItem("sc-feedback")||"[]");
    if(path==="admin/feedback"&&token==="ADMIN"&&method==="GET")return all;
    if(!token||["ADMIN","STAFF"].includes(token)||path!=="orders/feedback")throw Error("Access denied");
    if(method==="GET")return all.filter(r=>r.id===token);
    const message=body?.message?.trim();
    if(method!=="PUT"||!message||message.length>500)throw Error("Check feedback");
    const row={id:token,name:restoreSession()?.user?.name||"Customer",message,updated:new Date().toISOString()};
    localStorage.setItem("sc-feedback",JSON.stringify([row,...all.filter(r=>r.id!==token)]));
    return row;
  }
  if(path.startsWith("admin/sales?")) return demoReport(token,new URLSearchParams(path.split("?")[1]));
  if (path === "orders/campus") return campus(token, isStudent(token));
  if (path.includes("/ratings/") && method === "PUT")
    return rate(path, token, body);
  if (path === "orders/service" || path === "kitchen/service")
    return service(token, method, body);
  if (
    path.endsWith("/pickup") ||
    path.endsWith("/receipt") ||
    path.startsWith("kitchen/pickup/")
  )
    return demoPickup(path, token, body);
  if (path.startsWith("payments/") || path.startsWith("counter"))
    return demoCounter(path, token, method, body);
  if (["register","login","recover"].includes(path)) return authenticate(path,body);
  if (path.startsWith("kitchen") && token !== "STAFF") throw Object.assign(Error("Staff only"),{ status:403 });
  const data =
    JSON.parse(localStorage.getItem(key) || "null") || structuredClone(seed);
  if (!data.expanded) {
    const category = data.categories.find((c) => c.name === "Desserts") || {
      id: Math.max(4, ...data.categories.map((c) => c.id)) + 1,
      name: "Desserts",
    };
    if (!data.categories.includes(category)) data.categories.push(category);
    let next = Math.max(8, ...data.items.map((i) => i.id));
    for (const row of seed.items.slice(8)) {
      const categoryId = row.categoryId === 5 ? category.id : row.categoryId;
      if (
        data.categories.some((c) => c.id === categoryId) &&
        !data.items.some((i) => i.name === row.name)
      )
        data.items.push({ ...row, id: ++next, categoryId });
    }
    data.expanded = true;
    localStorage.setItem(key, JSON.stringify(data));
  }
  for (const item of data.items)
    item.vegetarian ??= seed.items.some(
      (s) => s.name === item.name && s.name !== "Brownie Sundae",
    );
  if (
    path.startsWith("orders?") ||
    path.startsWith("kitchen/refunds") ||
    /\/(cancel|reorder|care|refund)$/.test(path)
  )
    return care(path, token, method, body, data.items);
  if (path.startsWith("kitchen") && token === "STAFF")
    return kitchen(path, method, body);
  if (path.startsWith("orders"))
    return orders(data.items, token, path, method, body);
  if (path.startsWith("cart"))
    return demoCart(data.items, token, path, method, body, version);
  for (const entry of [...data.categories, ...data.items]) entry.version ??= 0;
  if (method === "GET" && path.startsWith("items/")) {
    const dish = data.items.find(
      (item) => item.id === Number(path.split("/")[1]),
    );
    if (!dish) throw Object.assign(Error("Dish removed"), { status: 404 });
    return dish;
  }
  if (method === "GET")
    return data[path].sort((a, b) => a.name.localeCompare(b.name));
  if (token !== "ADMIN") throw Error("Admin access required.");
  const [, type, id] = path.split("/");
  const list = data[type],
    row = list.find((x) => x.id === Number(id));
  if (method !== "POST" && !row) throw Error("Entry no longer exists.");
  if (row && version !== row.version)
    throw Object.assign(
      Error(
        "Another admin changed this entry. Review the latest version before editing again.",
      ),
      { status: 412 },
    );
  if (row) row.version++;
  if (method === "DELETE") {
    if (
      type === "categories" &&
      data.items.some((x) => x.categoryId === row.id)
    )
      throw Error("Move or delete the dishes in this category first.");
    list.splice(list.indexOf(row), 1);
  } else if (method === "PATCH") row.available = body.available;
  else {
    const name = body.name.trim();
    if (!name) throw Error("Enter a name.");
    if (
      list.some(
        (x) =>
          x !== row &&
          x.name.toLowerCase() === name.toLowerCase() &&
          x.categoryId === body.categoryId,
      )
    )
      throw Error("Name already in use.");
    if (row) Object.assign(row, body, { name, id:row.id, version:row.version });
    else list.push({ ...body, name, id: Date.now() });
  }
  localStorage.setItem(key, JSON.stringify(data));
}


function orders(menu, token, path, method, body) {
  const key = "demo-orders-" + token;
  const saved = JSON.parse(localStorage.getItem(key) || "[]");
  if (path === "orders" && method === "GET")
    return saved.slice(0, 10).map((order) => order.summary);
  if (method === "GET" && path !== "orders/review") {
    const ticket = saved.find(order => order.summary.id === path.split("/")[1]);
    if (!ticket) throw Object.assign(Error(), {status:404});
    return {
      ...ticket,
      summary: {...ticket.summary, refundStatus:ticket.refund?.status},
      queueEstimate:demoQueueForecast(orderStore("STAFF").tickets, Date.now()).get(ticket.summary.id) ?? null,
      lines:ticket.lines.map((line,i)=>({...line,lineId:i+1,reviewed:reviewed(ticket.summary.id,i+1)})),
    };
  }
  const cart = demoCart(menu, token, "cart", "GET");
  const penalty=due(token,saved);
  const reviewId = JSON.stringify(penalty?[cart,penalty]:cart);
  const { wallet } = campus(token, isStudent(token));
  if (path === "orders/review") return { cart, reviewId, wallet, penalty };
  if (method === "POST") {
    const prior = saved.find((entry) => entry.requestId === body.requestId);
    if (prior) {
      if (
        prior.reviewId !== body.reviewId ||
        (prior.summary.coupon || null) !== (body.coupon || null) ||
        (prior.summary.pickupAt || null) !== (body.pickupAt || null)
      )
        throw Object.assign(Error(), { status: 409 });
      return prior;
    }
    if (
      body.coupon &&
      (body.coupon !== "CAMPUS10" || !wallet.coupons || cart.subtotal < 50)
    )
      throw Object.assign(Error(), { status: 409 });
    validate(body);
    if(penalty?.pendingOrder || body.acceptedPenalty!==penalty?.amount)throw Object.assign(Error(),{status:412});
    if (!cart.ready || reviewId !== body.reviewId)
      throw Object.assign(Error(), { status: 412 });
    const order = {
      penaltyLine:penalty?.line,
      requestId: body.requestId,
      reviewId,
      customerName: restoreSession()?.token === token ? restoreSession()?.user.name || null : null,
      history: [{ status: "AWAITING_PAYMENT", at: new Date().toISOString() }],
      summary: {
        pickupAt: body.pickupAt || null,
        id: crypto.randomUUID(),
        status: "AWAITING_PAYMENT",
        paymentStatus: "PENDING",
        createdAt: new Date().toISOString(),
        coupon: body.coupon || null,
        reviewPenalty:penalty?.amount||0,
        total:
          (Math.round(cart.subtotal * 100) + (penalty?.amount||0)*100 - (body.coupon ? 1000 : 0)) / 100,
      },
      lines: cart.lines.map((row) => ({
        itemId: row.itemId,
        name: row.name,
        quantity: row.quantity,
        unitPrice: row.price,
        prepMinutes: prep(menu.find(d => d.id === row.itemId) ?? {}),
      })),
    };
    localStorage.setItem(key, JSON.stringify([order, ...saved]));
    localStorage.setItem(
      "demo-cart-" + token,
      JSON.stringify({ version: cart.version + 1, lines: [] }),
    );
    return order;
  }
  throw Object.assign(Error("Unknown order action"), {status:400});
}
