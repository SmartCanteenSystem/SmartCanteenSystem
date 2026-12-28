import {resetPreview,customerSession} from "./previewSession";
import React from "react";
import { sampleRewards } from "./demoCampus";
import "./controls.css";
export default function Controls({ session, setSession, logout }) {
  return (
    <details className="preview-tools">
      <summary>Demo · Switch role ⌄</summary>
      <nav
        aria-label="Preview controls"
        onClick={(e) => {
          e.currentTarget.parentNode.open = false;
        }}
      >
        <span className="text-sm font-semibold">Local demo data</span>
        <a className="underline text-sm" href="#/items/999999">
          Try a removed dish
        </a>
        <button
          onClick={() => {
            sampleRewards();
            location.reload();
          }}
        >
          Load reward demo
        </button>
        {["STUDENT", "STAFF", "ADMIN"].map((role) => (
          <button
            key={role}
            aria-pressed={session?.user.role === role}
            className={session?.user.role === role ? "primary" : ""}
            onClick={() => setSession(role==="STUDENT"?customerSession():{token:role,user:{role}})}
          >
            {role === "ADMIN"
              ? "Admin"
              : role === "STAFF"
                ? "Kitchen"
                : "Customer"}
          </button>
        ))}
        <button
          onClick={() =>
            logout()
          }
        >
          Login screen
        </button>
        <button
          onClick={() => {
            resetPreview();
            localStorage.removeItem("canteen-preview-v1");
            localStorage.removeItem("sc-feedback");
            localStorage.removeItem("demo-counter");
            localStorage.removeItem("demo-service");
            localStorage.removeItem("demo-dish-settings");
            for (const key of Object.keys(localStorage))
              if (
                key.startsWith("canteen-favourites-") ||
                key.startsWith("demo-cart-") ||
                key.startsWith("canteen-read-") ||
                key.startsWith("demo-orders-")
              )
                localStorage.removeItem(key);
            location.reload();
          }}
        >
          Reset demo
        </button>
      </nav>
    </details>
  );
}
