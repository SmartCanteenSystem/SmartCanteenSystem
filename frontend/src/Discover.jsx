import {useAvatar} from "./Mobile";
import { useSlide } from "./Interactions";
import { PointerSetting } from "./Experience";
import React, { useRef, useState, useEffect } from "react";
import {
  Heart,
  House,
  ShoppingBag,
  ReceiptText,
  UserRound,
  ChevronRight,
  Wallet,
  Undo2,
  Pencil,
  LogOut,
  MapPin,
  X,
  Mic,
  Leaf,
  ArrowUpDown,
} from "lucide-react";

export function Shortcuts({ price, setPrice, veg, setVeg, sort, setSort }) {
  return (
    <div className="shortcuts">
      <button aria-pressed={veg} onClick={() => setVeg(!veg)}>
        <Leaf size={16} />
        Veg only
      </button>
      <label className={price ? "has-price" : ""}>
        <select
          aria-label="Budget"
          value={price}
          onChange={(e) => setPrice(Number(e.target.value))}
        >
          <option value={0}>Budget</option>
          {[30, 50, 80].map((n) => (
            <option key={n} value={n}>
              ₹{n} or less
            </option>
          ))}
        </select>
      </label>
      <label>
        <ArrowUpDown size={16} />
        <select
          aria-label="Sort menu"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="">Sort by</option>
          <option value="asc">Price ↑</option>
          <option value="desc">Price ↓</option>
          <option value="az">Name A–Z</option>
        </select>
      </label>
    </div>
  );
}

export function Account({ user, profile, logout, orders, saved, showSaved }) {
  const key = "canteen-name-" + (user.email || user.role);
  const [avatar,picker]=useAvatar(key,user.avatar ?? 3);
  const [name, rename] = useState(() => {
    try {
      return localStorage.getItem(key) || "";
    } catch {
      return "";
    }
  });
  const [editing, edit] = useState(false),
    [draft, write] = useState("");
  const display = name || user.name || user.email?.split("@")[0] || "Campus guest";
  function close() {
    profile.current.close();
    edit(false);
  }
  const links = [
    [ReceiptText, "Past orders", () => orders.current(false)],
    [Undo2, "My refunds", () => orders.current(true)],
    [Heart, "Favourites · " + saved, showSaved],
  ];
  return (
    <>
      <button
        aria-label="Open account"
        className="avatar" style={avatar}
        onClick={() => profile.current.showModal()}
      >

      </button>
      <dialog
        className="profile-sheet"
        ref={profile}
        aria-label="My account"
        onCancel={() => edit(false)}
      >
        <div className="sheet-head">
          <h2>My account</h2>
          <button onClick={close} aria-label="Close account">
            <X size={18} />
          </button>
        </div>
        <div className="person">
          <span style={avatar} aria-hidden="true"/>
          <div>
            <h3>{display}</h3>
            {user.mobile && <p>+91 {user.mobile}</p>}
            <p>
              {user.email || "MET Nashik"} · {user.role.toLowerCase()}
            </p>
          </div>
          <button
            aria-label="Edit display name"
            onClick={() => {
              write(name);
              edit(true);
            }}
          >
            <Pencil size={16} />
          </button>
        </div>
        {picker}
        {editing && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              rename(draft.trim());
              try {
                localStorage.setItem(key, draft.trim());
              } catch {}
              edit(false);
            }}
          >
            <label>
              Display name on this device
              <input
                maxLength={32}
                value={draft}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <button className="primary mt-2">Save name</button>
          </form>
        )}
        <div className="account-links">
          <PointerSetting />
          {links.map(([Icon, title, action]) => (
            <button
              key={title}
              onClick={() => {
                close();
                action();
              }}
            >
              <Icon size={19} />
              {title}
              <ChevronRight size={16} />
            </button>
          ))}
          <details>
            <summary>
              <Wallet size={19} />
              Payment methods
              <ChevronRight size={16} />
            </summary>
            <p>
              Choose UPI or pay cash at the counter. For UPI, submit the 12-digit UTR for staff verification.
            </p>
          </details>
          <details>
            <summary>
              <MapPin size={19} />
              Pickup &amp; help
              <ChevronRight size={16} />
            </summary>
            <p>
              When ready, open your order and show the pickup QR at MET Nashik
              canteen. Show your order number at the counter for payment help or
              a paid cancellation before preparation starts.
            </p>
          </details>
        </div>
        <button
          className="danger signout"
          onClick={() => {
            close();
            logout();
          }}
        >
          <LogOut size={18} />
          Sign out
        </button>
      </dialog>
    </>
  );
}

export function Dock({ home, showSaved, saved, orders, profile, basket }) {
  const actions = [
    home,
    showSaved,
    basket.openCart,
    () => orders.current(false),
    () => profile.current.showModal(),
  ];
  const [preview, handlers] = useSlide(5, (i) => actions[i]());
  const current = preview ?? Number(saved);
  return (
    <nav
      {...handlers}
      aria-label="Quick navigation"
      className="dock"
      style={{ "--slot": current }}
    >
      <i aria-hidden="true" className="dock-highlight" />
      {[House, Heart, ShoppingBag, ReceiptText, UserRound].map((Icon, i) => {
        const label = ["Menu", "Saved", "Cart", "Orders", "Profile"][i];
        const count = basket.cart?.count || 0;
        return (
          <button
            key={label}
            aria-label={i === 3 ? "My orders" : i === 2 ? "Open cart" : label}
            aria-pressed={i < 2 ? Number(saved) === i : undefined}
            data-selected={current === i}
            onClick={actions[i]}
          >
            <Icon />
            {label}
            {i === 2 && count > 0 && <b>{count}</b>}
          </button>
        );
      })}
    </nav>
  );
}
