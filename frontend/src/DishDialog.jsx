import { Photo } from "./Storefront";
import React, { useEffect, useRef, useState } from "react";
import { request } from "./api";
import { formatPrice } from "./menu";

export function DishDialog({ id, token, logout, onClose }) {
  const dialog = useRef(null);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState({ state: "loading" });
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    let active = true,
      running = false;
    async function read() {
      if (running) return;
      running = true;
      try {
        const dish = await request("items/" + id, token);
        if (active) setResult({ state: "ready", dish });
      } catch (error) {
        if (!active) return;
        if (error.status === 401) logout(error.message);
        else setResult({ state: error.status === 404 ? "removed" : "offline" });
      } finally {
        running = false;
      }
    }
    read();
    const timer = setInterval(read, 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id, token, attempt]);
  const { dish, state } = result;
  return (
    <dialog ref={dialog} aria-labelledby="dish-title" onCancel={onClose}>
      <div aria-live="polite">
        {dish && (
          <div className="detail-photo">
            <Photo name={dish.name} />
          </div>
        )}
        <small>Dish details</small>
        <h2 id="dish-title" className="my-4">
          {dish?.name ??
            {
              loading: "Loading dish…",
              removed: "This dish is no longer on the menu",
              offline: "Couldn’t load this dish",
            }[state]}
        </h2>
        {dish && (
          <>
            <p>{dish.description || "No description available."}</p>
            <div className="flex justify-between my-5">
              <strong>{formatPrice(dish.price)}</strong>
              <b>{dish.available ? "Available" : "Sold out"}</b>
            </div>
          </>
        )}
        {state === "removed" && (
          <p>Your filters are saved. Return to see the current menu.</p>
        )}
        {state === "offline" && (
          <button
            onClick={() => {
              setResult({ state: "loading" });
              retry((n) => n + 1);
            }}
          >
            Retry
          </button>
        )}
      </div>
      <button className="primary mt-5" onClick={onClose}>
        Back to menu
      </button>
    </dialog>
  );
}
