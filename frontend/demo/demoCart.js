import {prep} from "../src/prep.js";
export function demoCart(menu, token, path, method, body, version) {
  const key = "demo-cart-" + token;
  const cart = JSON.parse(
    localStorage.getItem(key) || '{"version":0,"lines":[]}',
  );
  const list = cart.lines;
  if (method === "POST") {
    const item = menu.find((x) => x.id === body.itemId);
    const line = list.find((x) => x.id === body.itemId);
    if (!item?.available || line?.quantity >= 20)
      throw Object.assign(Error(), { status: 409 });
    if (line) line.quantity++;
    else
      list.push({
        id: item.id,
        itemId: item.id,
        name: item.name,
        quantity: 1,
        savedPrice: item.price,
      });
  } else if (method !== "GET") {
    if (cart.version !== version) throw Object.assign(Error(), { status: 412 });
    const row = list.find((x) => x.id === Number(path.split("/").pop()));
    if (!row) throw Object.assign(Error(), { status: 404 });
    if (method === "DELETE") list.splice(list.indexOf(row), 1);
    else {
      const item = menu.find(x => x.id === row.id);
      if (!Number.isInteger(body.quantity) || body.quantity < 1 || body.quantity > 20 ||
          (!item?.available && body.quantity > row.quantity))
        throw Object.assign(Error(), { status: 409 });
      if (body.acceptedPrice != null && body.acceptedPrice !== item?.price)
        throw Object.assign(Error(), { status: 412 });
      row.quantity = body.quantity;
      if (body.acceptedPrice != null) row.savedPrice = body.acceptedPrice;
    }
  }
  if (method !== "GET") {
    cart.version++;
    localStorage.setItem(key, JSON.stringify(cart));
  }
  const lines = list.map((line) => {
    const item = menu.find((x) => x.id === line.id);
    const price = item?.price ?? line.savedPrice;
    return {
      ...line,
      name: item?.name ?? line.name,
      price,
      priceChanged: price !== line.savedPrice,
      available: !!item?.available,
      prepMinutes: prep(item ?? {}),
      amount: item?.available
        ? (Math.round(price * 100) * line.quantity) / 100
        : 0,
    };
  });
  return {
    lines,
    version: cart.version,
    ready:
      lines.length > 0 && lines.every((x) => x.available && !x.priceChanged),
    subtotal: lines.reduce((a, b) => a + Math.round(b.amount * 100), 0) / 100,
    count: lines.reduce((a, b) => a + b.quantity, 0),
  };
}
