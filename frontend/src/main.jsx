import Kitchen from "./Kitchen";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import Auth from "./Auth";
import Admin from "./Admin";
import { request } from "./api";
import { useCart } from "./Cart";
import { DishDialog } from "./DishDialog";
import { filterMenu, dishId } from "./menu";
import "@fontsource-variable/dm-sans/index.css";
import { Top, Featured, SearchBox, Filters, FoodCard } from "./Storefront";
import "./style.css";

function Menu({ session, logout }) {
  const [categories, setCategories] = useState([]),
    [items, setItems] = useState([]);
  const [q, search] = useState(""),
    [category, select] = useState(""),
    [status, filter] = useState("");
  const [edit, setEdit] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const basket = useCart(session, logout);
  const admin = session.user.role === "ADMIN";
  const [selected, choose] = useState(() => dishId(location.hash));
  const sequence = useRef(0);
  useEffect(() => {
    function navigate() {
      const id = dishId(location.hash);
      choose(id);
      if (!id) load();
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  function closeDish() {
    history.replaceState(null, "", location.pathname + location.search);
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
      setCategories(c);
      setItems(i);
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
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => {
      sequence.current++;
      clearInterval(timer);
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
  function toggle(id) {
    const next = saved.includes(id)
      ? saved.filter((x) => x !== id)
      : [...saved, id];
    remember(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
  }
  const results = filterMenu(items, q, category, status).filter(
    (item) => !onlySaved || saved.includes(item.id),
  );
  const active = !!(q || category || status || onlySaved);
  const [toast, notify] = useState("");
  useEffect(() => {
    notify(basket.message);
    const timer = setTimeout(() => notify(""), 2000);
    return () => clearTimeout(timer);
  }, [basket.cart?.version, basket.message]);
  const current = Math.min(page, Math.max(1, Math.ceil(results.length / 9)));
  function clear() {
    showSaved(false);
    search("");
    select("");
    filter("");
    setPage(1);
  }
  return (
    <>
      <Top logout={logout} basket={basket}>
        <SearchBox
          q={q}
          onSearch={(value) => {
            search(value);
            setPage(1);
          }}
        />
      </Top>
      <main className="menu-page">
        {basket.enabled && !active && !loading && (
          <Featured items={items} basket={basket} />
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
          {...{ categories, category, status, onlySaved }}
          onCategory={(v) => {
            select(v);
            setPage(1);
          }}
          onStatus={(v) => {
            filter(v);
            setPage(1);
          }}
          onSaved={
            admin
              ? null
              : () => {
                  showSaved(!onlySaved);
                  setPage(1);
                }
          }
          load={() => {
            load();
            basket.refresh();
          }}
        />
        {error && <p role="alert">{error}</p>}
        {loading ? (
          <div className="catalog" aria-label="Loading menu">
            {[1, 2, 3, 4].map((x) => (
              <div className="skeleton" key={x} />
            ))}
          </div>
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
            <section className="catalog">
              {results.slice((current - 1) * 9, current * 9).map((row) => (
                <FoodCard
                  key={row.id}
                  row={row}
                  category={
                    categories.find((c) => c.id === row.categoryId)?.name
                  }
                  basket={basket}
                  liked={saved.includes(row.id)}
                  onLike={() => toggle(row.id)}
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
            </section>
            {results.length > 9 && (
              <div className="tools">
                <button
                  disabled={current === 1}
                  onClick={() => setPage(current - 1)}
                >
                  Previous
                </button>{" "}
                Page {current}
                <button
                  disabled={current * 9 >= results.length}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
        {selected && !edit && (
          <DishDialog
            key={selected}
            id={selected}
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
    </>
  );
}

function App() {
  const [session, setSession] = useState(null),
    [notice, setNotice] = useState("");
  function logout(message = "") {
    setSession(null);
    setNotice(message);
  }
  return (
    <>
      {(!session || session.user.role === "STAFF") && (
        <Top logout={session ? logout : null} />
      )}
      {session?.user.role === "STAFF" ? (
        <Kitchen session={session} logout={logout} />
      ) : session ? (
        <Menu session={session} logout={logout} />
      ) : (
        <Auth notice={notice} onLogin={setSession} />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
