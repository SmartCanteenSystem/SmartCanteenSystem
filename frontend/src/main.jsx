import Kitchen from "./Kitchen";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import Auth from "./Auth";
import Admin from "./Admin";
import { request } from "./api";
import { CartButton, useCart } from "./Cart";
import { DishDialog } from "./DishDialog";
import { filterMenu, dishId, formatPrice } from "./menu";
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
  const results = filterMenu(items, q, category, status);
  const current = Math.min(page, Math.max(1, Math.ceil(results.length / 9)));
  function clear() {
    search("");
    select("");
    filter("");
    setPage(1);
  }
  return (
    <main>
      <small>
        {admin ? "CATALOG MANAGEMENT" : "MET NASHIK  /  CAMPUS MENU"}
      </small>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>
          Today’s menu<span>.</span>
        </h1>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              load();
              basket.refresh();
            }}
          >
            ↻ Refresh
          </button>
          {basket.enabled && <CartButton state={basket} />}
        </div>
      </div>
      {basket.enabled && (
        <div aria-live="polite" className="mt-2">
          {basket.error || basket.message}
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
      <div className="grid gap-3 my-7 sm:grid-cols-[2fr_1fr_1fr]">
        <input
          type="search"
          aria-label="Search menu"
          placeholder="Search dishes or ingredients"
          value={q}
          onChange={(e) => {
            search(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => {
            select(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Availability"
          value={status}
          onChange={(e) => {
            filter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All availability</option>
          <option value="true">Available</option>
          <option value="false">Sold out</option>
        </select>
      </div>
      {error && <p role="alert">{error}</p>}
      {loading ? (
        <p>Loading menu…</p>
      ) : !results.length ? (
        <p>
          No dishes found. <button onClick={clear}>Clear filters</button>
        </p>
      ) : (
        <>
          <div className="flex justify-between items-center mb-4">
            <p aria-live="polite">
              {results.length} {results.length === 1 ? "dish" : "dishes"}
            </p>
            <button className="link" onClick={clear}>
              Clear filters
            </button>
          </div>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.slice((current - 1) * 9, current * 9).map((row) => (
              <article key={row.id}>
                <div className="flex items-center justify-between gap-2">
                  <small>
                    {categories.find((c) => c.id === row.categoryId)?.name}
                  </small>
                  <b className={row.available ? "available" : "sold"}>
                    {row.available ? "Available" : "Sold out"}
                  </b>
                </div>
                <h3>{row.name}</h3>
                <div className="flex items-center justify-between gap-2">
                  <strong>{formatPrice(row.price)}</strong>
                  {basket.enabled && (
                    <button
                      className="primary"
                      disabled={!row.available || basket.busy}
                      onClick={() => basket.add(row)}
                    >
                      Add to cart
                    </button>
                  )}
                </div>
                <a
                  className="block mt-4 border-t border-stone-200 pt-3 font-semibold text-green-800 underline underline-offset-4"
                  href={"#/items/" + row.id}
                  aria-label={"Dish details for " + row.name}
                >
                  Dish details
                </a>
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
              </article>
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
      <header>
        <div className="flex items-center gap-3">
          <div className="logo" aria-hidden="true">
            ♨
          </div>
          Smart Canteen
        </div>
        {session && <button onClick={() => logout()}>Sign out</button>}
      </header>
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
