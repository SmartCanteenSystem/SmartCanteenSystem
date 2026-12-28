import {Reviews} from "./Reviews";
import {ConnectionNotice} from "./Connection";
import "./release.css";
import {visiblePoll} from "./visiblePoll.js";
import Audit from "./Audit.jsx";
import Sales from "./Sales.jsx";
import { CampusHub, useCampus } from "./Campus";
import { recommendations } from "./campus";
import { Service } from "./Planner";
import { Pointer, LayoutControl, Spotlight } from "./Experience";
import { Activity } from "./Pickup";
import Kitchen from "./Kitchen";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import Auth from "./Auth";
import {restoreSession,rememberSession} from "./session";
import Admin from "./Admin";
import { request } from "./api";
import { useCart } from "./Cart";
import { DishDialog } from "./DishDialog";
import { filterMenu, dishId } from "./menu";
import "@fontsource-variable/dm-sans/index.css";
import { Top, Featured, SearchBox, Filters, FoodCard } from "./Storefront";
import "./style.css";
import "./board.css";
import "./island.css";
import "./finish.css";
import "./motion.css";
import "./polish.css";
import "./dish.css";
import "./mobile.css";
import "./access.css";
import {readResume,rememberScreen} from "./resume";
import {Feedback} from "./Personal";
import {AppSounds,Greeting} from "./Mobile";
import {TrendSettings,useTrends} from "./Trends";
import { PinBoard, MenuSkeleton } from "./PinBoard";
import { Sizer, MenuMotion } from "./Interactions";
import { Dock, Shortcuts } from "./Discover";

// Background refreshes normally return exactly the same menu.
function samePayload(old, next) {
  return JSON.stringify(old) === JSON.stringify(next) ? old : next;
}

function Menu({ session, logout }) {
  const [categories, setCategories] = useState([]),
    [items, setItems] = useState([]);
  const [q, search] = useState(""),
    [category, select] = useState(""),
    [status, filter] = useState("");
  const [edit, setEdit] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const basket = useCart(session, logout);
  const [resume,setResume]=useState(readResume);
  function dismissResume() {
    setResume(null);
    rememberScreen(null);
  }
  basket.dismissResume=dismissResume;
  const admin = session.user.role === "ADMIN";
  const [infoId,openInfo]=useState(null);
  const [selected, choose] = useState(() => dishId(location.hash));
  const sequence = useRef(0);
  useEffect(() => {
    function navigate() {
      const id = dishId(location.hash);
      if(!id)openInfo(null);
      choose(id);
      if (!id) load();
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  function closeDish() {
    history.replaceState(null, "", location.pathname + location.search);
    openInfo(null);
    choose(null);
    load();
  }
  async function load() {
    const id = ++sequence.current;
    try {
      const [c, i] = await Promise.all(
        ["categories", "items"].map((path) => request(path, session.token)),
      );
      if (id !== sequence.current) return;
      setCategories(old=>samePayload(old,c));
      setItems(old=>samePayload(old,i));
      setError("");
      select((prev) => (c.some((x) => String(x.id) === prev) ? prev : ""));
      return { categories: c, items: i };
    } catch (e) {
      if (id !== sequence.current) return;
      if (e.status === 401) logout(e.message);
      else
        setError(
          "Could not refresh the menu. Displayed items may be out of date.",
        );
    } finally {
      if (id === sequence.current) setLoading(false);
    }
  }
  useEffect(() => {
    const stop = visiblePoll(load, 15000);
    return () => {
      sequence.current++;
      stop();
    };
  }, []);
  async function mutate(path, method, data, version) {
    try {
      await request("admin/" + path, session.token, method, data, version);
      await load();
    } catch (e) {
      if (e.status === 401) logout(e.message);
      throw e;
    }
  }
  const [onlySaved, showSaved] = useState(false);
  const storageKey =
    "canteen-favourites-" + (session.user.email || session.user.role);
  const [saved, remember] = useState(() => {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  });
  const toggle = React.useCallback(id => {
    remember(previous => previous.includes(id)
      ? previous.filter(value=>value!==id)
      : [...previous,id]);
  }, []);
  useEffect(()=>{
    try { localStorage.setItem(storageKey,JSON.stringify(saved)) } catch {}
  }, [saved,storageKey]);
  const showIngredients = React.useCallback(id=>{
    openInfo(id);
    location.hash="/items/"+id;
  },[]);
  // Stable actions let unchanged cards skip rendering. Always use the latest
  // cart version for quantity updates, even if another item changed.
  const latestBasket = useRef(basket);
  React.useLayoutEffect(()=>{latestBasket.current=basket});
  const cardActions = React.useMemo(()=>({
    enabled:basket.enabled,
    busy:basket.busy,
    add:row=>latestBasket.current.add(row),
    change:(...args)=>latestBasket.current.change(...args)
  }), [basket.enabled,basket.busy]);
  const [price, setPrice] = useState(0),
    [veg, setVeg] = useState(false),
    [sort, setSort] = useState("");
  const orders = useRef(null),
    profile = useRef(null);
  const favourites = React.useMemo(() => new Set(saved), [saved]);
  const lineByItem = React.useMemo(() => new Map(
    (basket.cart?.lines || []).map(line => [line.itemId, line])
  ), [basket.cart]);
  const categoryNames = React.useMemo(() => new Map(
    categories.map(c => [c.id, c.name])
  ), [categories]);
  const results = React.useMemo(() => {
    const results = filterMenu(items, q, category, status).filter(
      (item) =>
        (!onlySaved || favourites.has(item.id)) &&
        (!price || item.price <= price) &&
        (!veg || item.vegetarian),
    );
    if (sort)
      results.sort((a, b) =>
        sort === "az"
          ? a.name.localeCompare(b.name)
          : sort === "asc"
            ? a.price - b.price
            : b.price - a.price,
      );
    return results;
  }, [items, q, category, status, onlySaved, favourites, price, veg, sort]);
  const active = !!(
    q ||
    category ||
    status ||
    onlySaved ||
    price ||
    veg ||
    sort
  );
  function go(saved) {
    clear();
    showSaved(saved);
    window.scrollTo({
      top: 0,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const [displayName,rename]=useState(()=>{
    try{return localStorage.getItem("canteen-name-"+(session.user.email||session.user.role))?.trim()||""}
    catch{return ""}
  });
  const account = {
    name:displayName,rename,
    token: session.token,
    user: session.user,
    profile,
    logout,
    orders,
    saved: saved.length,
    showSaved: () => go(true),
  };
  const campus = useCampus(session.token, basket.enabled);
  const trends = useTrends(items, campus?.today);
  const picks = recommendations(items, campus?.favourites || [], saved);
  basket.orders = orders;
  const [toast, notify] = useState("");
  useEffect(() => {
    notify(basket.message);
    const timer = setTimeout(() => notify(""), 2000);
    return () => clearTimeout(timer);
  }, [basket.cart?.version, basket.message]);
  function clear() {
    setPrice(0);
    setSort("");
    setVeg(false);
    showSaved(false);
    search("");
    select("");
    filter("");
  }
  return (
    <>
      <Top
        role={session.user.role}
        logout={logout}
        basket={basket}
        account={account}
      >
        <SearchBox
          quick={
            basket.enabled && <Spotlight items={items} account={account} />
          }
          q={q}
          onSearch={(value) => {
            search(value);
            if (window.scrollY > 160)
              window.scrollTo({ top: 0, behavior: "instant" });
          }}
        />
      </Top>
      <main className="menu-page">
        {(basket.enabled||admin)&&<div className="personal-row">
          {basket.enabled?<Greeting name={displayName||session.user.name}/>:<strong>Menu management</strong>}
          <Feedback token={session.token} admin={admin}/>
        </div>}
        {basket.enabled && resume && !selected && (
          <section className="resume-actions" aria-label="Continue after sign-in">
            <button className="primary" onClick={()=>{
              dismissResume();
              if(resume==="cart") basket.openCart();
              else orders.current(false,resume==="orders"?null:resume);
            }}>{resume==="cart"?"Resume checkout":resume==="orders"?"Check recent orders":"Resume order"}</button>
            <button onClick={dismissResume}>Dismiss</button>
          </section>
        )}
        {admin && <Sales token={session.token}/>}
        {admin && <Audit token={session.token}/>}
        {admin && <Reviews admin token={session.token}/>}
        {admin && <TrendSettings token={session.token}/>}
        {basket.enabled && (
          <Service token={session.token}>
            <CampusHub token={session.token} data={campus} owner={storageKey} orders={orders} />
          </Service>
        )}
        {basket.enabled && (
          <Activity token={session.token} orders={orders} logout={logout} />
        )}
        {basket.enabled && !active && !loading && (
          <Featured items={items} basket={basket} picksForYou={picks} />
        )}
        <div className="menu-heading">
          <h2>
            {admin
              ? "Manage menu"
              : onlySaved
                ? "Favourites"
                : q
                  ? "Search results"
                  : "Today’s menu"}
          </h2>
          <span aria-live="polite">
            {results.length} {results.length === 1 ? "dish" : "dishes"}
          </span>
          {!admin && (
            <>
              <Sizer />
              <LayoutControl />
            </>
          )}
          {active && (
            <button className="link" onClick={clear}>
              Clear filters
            </button>
          )}
        </div>
        {basket.error && <p role="alert">{basket.error}</p>}
        {toast && (
          <div className="snack" role="status">
            {toast}
          </div>
        )}
        {admin && (
          <div className="tools">
            <button
              className="primary"
              disabled={!categories.length}
              onClick={() => setEdit({ type: "items" })}
            >
              + Add item
            </button>
            <button onClick={() => setEdit({ type: "categories" })}>
              + Add category
            </button>
            {categories.map((row) => (
              <button
                key={row.id}
                onClick={() => setEdit({ type: "categories", row })}
              >
                Edit {row.name}
              </button>
            ))}
          </div>
        )}
        <Filters
          quick={
            !admin && (
              <Shortcuts {...{ price, setPrice, veg, setVeg, sort, setSort }} />
            )
          }
          {...{ categories, category, status, onlySaved }}
          onCategory={(v) => {
            select(v);
          }}
          onStatus={(v) => {
            filter(v);
          }}
          onSaved={
            admin
              ? null
              : () => {
                  showSaved(!onlySaved);
                }
          }
          load={() => {
            load();
            basket.refresh();
          }}
        />
        {error && <p role="alert">{error} <button onClick={load}>Retry menu</button></p>}
        {loading ? (
          <MenuSkeleton />
        ) : !results.length ? (
          <div className="empty">
            <h3>
              {onlySaved && !saved.length
                ? "No favourites yet"
                : "No dishes found"}
            </h3>
            <p>
              {onlySaved && !saved.length
                ? "Tap the heart on a dish to save it here."
                : "Try another dish or clear your filters."}
            </p>
            <button onClick={clear}>Show all dishes</button>
          </div>
        ) : (
          <>
            <PinBoard>
              {results.map((row) => (
                <FoodCard
                  key={row.id}
                  row={row}
                  category={categoryNames.get(row.categoryId)}
                  basket={cardActions}
                  line={lineByItem.get(row.id)}
                  onInfo={showIngredients}
                  unit={trends.unit}
                  rule={trends.rules[row.id]}
                  share={trends.shares[row.id]||0}
                  liked={favourites.has(row.id)}
                  onLike={toggle}
                >
                  {admin && (
                    <div className="tools">
                      <button onClick={() => setEdit({ type: "items", row })}>
                        Edit
                      </button>
                      <button
                        onClick={() =>
                          mutate(
                            "items/" + row.id + "/availability",
                            "PATCH",
                            {
                              available: !row.available,
                            },
                            row.version,
                          ).catch(async (e) => {
                            if (e.status === 412 || e.status === 404)
                              await load();
                            setError(e.message);
                          })
                        }
                      >
                        {row.available ? "Mark sold out" : "Make available"}
                      </button>
                    </div>
                  )}
                </FoodCard>
              ))}
            </PinBoard>
          </>
        )}
        {selected && !edit && (
          <DishDialog
            key={selected}
            id={selected}
            startInfo={infoId===Number(selected)}
            basket={basket}
            liked={saved.includes(Number(selected))}
            onLike={()=>toggle(Number(selected))}
            trends={trends}
            token={session.token}
            logout={logout}
            onClose={closeDish}
          />
        )}
        {edit && (
          <Admin
            key={edit.row?.version}
            {...{ edit, setEdit, categories, mutate, load }}
          />
        )}
      </main>
      {basket.enabled && (
        <Dock
          basket={basket}
          home={() => go(false)}
          saved={onlySaved}
          showSaved={() => go(true)}
          orders={orders}
          profile={profile}
        />
      )}
    </>
  );
}

const demo = import.meta.env.MODE === "demo";
const Controls = demo ? React.lazy(() => import("../demo/Controls")) : null;
function App() {
  const [session, updateSession] = useState(() => demo ? restoreSession() : undefined),
    [notice, setNotice] = useState("");
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(demo) return;
    let active=true;
    restoreSession().then(value=>{if(active) updateSession(value)})
      .catch(()=>{if(active) setNotice("Could not reconnect. Check your connection.")});
    return ()=>{active=false};
  },[retry]);
  useEffect(()=>{
    if(demo)return;
    function changed(e){
      if(e.key==="canteen-session-id" && e.newValue!==session?.sessionId) location.reload();
    }
    window.addEventListener("storage",changed);
    return ()=>window.removeEventListener("storage",changed);
  },[session]);
  if(session===undefined) return <main className="p-8 text-center" role="status">
    {notice || "Restoring session…"}
    {notice && <button onClick={()=>{setNotice("");setRetry(n=>n+1)}}>Retry</button>}
  </main>;
  function setSession(next){rememberSession(next);updateSession(next)}
  async function logout(message = "") {
    if (!message) rememberScreen(null);
    if (!demo && session && !message) {
      try { await request("logout",session.token,"POST") }
      catch(e) {
        if(e.status!==401) message="Signed out locally. Server sign-out could not be confirmed.";
      }
    }
    setSession(null);
    setNotice(message);
  }
  return (
    <>
      <ConnectionNotice/><AppSounds/><MenuMotion/><Pointer />
      {demo && (
        <React.Suspense fallback={null}>
          <Controls {...{ session, setSession, logout }} />
        </React.Suspense>
      )}
      {(!session || session.user.role === "STAFF") && (
        <Top role={session?.user.role} logout={session ? logout : null} />
      )}
      {session?.user.role === "STAFF" ? (
        <Kitchen session={session} logout={logout} />
      ) : session ? (
        <Menu key={session.token} session={session} logout={logout} />
      ) : (
        <Auth notice={notice} onLogin={setSession} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
