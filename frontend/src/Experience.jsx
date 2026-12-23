import React, { useState, useRef, useEffect } from "react";
import {
  MousePointer2,
  LayoutGrid,
  List,
  Search,
  Heart,
  ReceiptText,
  UserRound,
  ChevronRight,
  Command,
  X,
} from "lucide-react";
import { Photo } from "./Storefront";
import { filterMenu, formatPrice } from "./menu";

function read(key, fallback) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function Pointer() {
  const halo = useRef(null);
  useEffect(() => {
    const root = document.documentElement,
      node = halo.current;
    const mouse = matchMedia("(any-hover:hover) and (any-pointer:fine)");
    const reduce = matchMedia("(prefers-reduced-motion:reduce)");
    let active = false,
      frame = 0,
      x = 0,
      y = 0,
      last = null;
    function hide() {
      if(node.hidden && last===null)return;
      node.hidden = true;
      node.classList.remove("pressing");
      last = null;
    }
    function prefs() {
      active = mouse.matches && !reduce.matches && read("canteen-pointer", "on") === "on";
      root.toggleAttribute("data-custom-pointer", active);
      hide();
    }
    function update() {
      frame = 0;
      node.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    }
    function move(event) {
      if (
        !active ||
        event.pointerType !== "mouse" ||
        reduce.matches ||
        event.target.closest(
          "input,textarea,select,dialog,[contenteditable],:disabled",
        )
      )
        return hide();
      x = event.clientX;
      y = event.clientY;
      if (event.target !== last) {
        last = event.target;
        node.classList.toggle(
          "hovering",
          !!last.closest('a,button,summary,[role="button"]'),
        );
      }
      if (!frame) frame = requestAnimationFrame(update);
      if(node.hidden)node.hidden = false;
    }
    function press() {
      if(active && !node.hidden)node.classList.add("pressing");
    }
    function release() {
      node.classList.remove("pressing");
    }
    prefs();
    const events = [
      [mouse, "change", prefs],
      [reduce, "change", prefs],
      [window, "canteen-pointer", prefs],
      [window, "pointermove", move],
      [window, "pointerdown", press],
      [window, "pointerup", release],
      [window, "pointercancel", hide],
      [window, "blur", hide],
      [root, "pointerleave", hide],
    ];
    events.forEach(([target, name, fn]) =>
      target.addEventListener(name, fn, { passive: true }),
    );
    return () => {
      cancelAnimationFrame(frame);
      root.removeAttribute("data-custom-pointer");
      events.forEach(([target, name, fn]) =>
        target.removeEventListener(name, fn),
      );
    };
  }, []);
  return (
    <div ref={halo} hidden aria-hidden="true" className="pointer-halo">
      <i />
    </div>
  );
}

export function PointerSetting() {
  const [enabled, set] = useState(() => read("canteen-pointer", "on") === "on");
  return (
    <button
      className="pointer-setting"
      role="switch"
      aria-checked={enabled}
      onClick={() => {
        save("canteen-pointer", enabled ? "off" : "on");
        set(!enabled);
        window.dispatchEvent(new Event("canteen-pointer"));
      }}
    >
      <MousePointer2 size={18} />
      Custom cursor
      <i />
    </button>
  );
}

export function LayoutControl() {
  const [list, set] = useState(() => read("canteen-layout", "grid") === "list");
  useEffect(() => {
    document.documentElement.classList.toggle("compact-menu", list);
    return () => document.documentElement.classList.remove("compact-menu");
  }, [list]);
  return (
    <div role="group" className="layout-switch" aria-label="Menu layout">
      {[
        [LayoutGrid, false, "Grid view"],
        [List, true, "List view"],
      ].map(([Icon, value, name]) => (
        <button
          key={name}
          title={name}
          aria-label={name}
          aria-pressed={list === value}
          onClick={() => {
            set(value);
            save("canteen-layout", value ? "list" : "grid");
          }}
        >
          <Icon size={17} />
        </button>
      ))}
    </div>
  );
}

export function Spotlight({ items, account }) {
  const modal = useRef(null),
    field = useRef(null),
    [q, search] = useState(""),
    [index, select] = useState(0);
  function open() {
    if (document.querySelector("dialog[open]")) return;
    select(0);
    search("");
    modal.current.showModal();
    field.current.focus();
  }
  useEffect(() => {
    function shortcut(e) {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, []);
  const actions = [
    [ReceiptText, "Orders & receipts", () => account.orders.current(false)],
    [Heart, "Favourites", account.showSaved],
    [UserRound, "My account", () => account.profile.current.showModal()],
  ];
  const options = [
    ...actions.filter((a) =>
      a[1].toLowerCase().includes(q.trim().toLowerCase()),
    ),
    ...filterMenu(items, q, "", "")
      .slice(0, q ? 8 : 3)
      .map((row) => [
        null,
        row.name,
        () => {
          location.hash = "/items/" + row.id;
        },
        row,
      ]),
  ];
  function choose(i) {
    if (!options[i]) return;
    modal.current.close();
    options[i][2]();
  }
  function key(e) {
    if (e.key === "Enter") {
      e.preventDefault();
      choose(index);
    } else if (["ArrowUp", "ArrowDown"].includes(e.key) && options.length) {
      e.preventDefault();
      const next =
        (index + (e.key === "ArrowDown" ? 1 : -1) + options.length) %
        options.length;
      select(next);
      modal.current
        .querySelectorAll(".jump-result")
        [next].scrollIntoView({ block: "nearest" });
    }
  }
  return (
    <>
      <button
        className="jump"
        aria-label="Open quick search"
        aria-keyshortcuts="Meta+k Control+k"
        title="Quick search · Ctrl or ⌘ K"
        onClick={open}
      >
        <Command size={15} />
        <span>K</span>
      </button>
      <dialog className="spotlight" aria-label="Quick search" ref={modal}>
        <div>
          <Search size={21} />
          <input
            ref={field}
            value={q}
            onKeyDown={key}
            aria-label="Search dishes and shortcuts"
            placeholder="Dishes and shortcuts"
            onChange={(e) => {
              search(e.target.value);
              select(0);
            }}
          />
          <button
            onClick={() => modal.current.close()}
            aria-label="Close quick search"
          >
            <X size={18} />
          </button>
        </div>
        {!options.length && <p>No matches. Try a dish or ingredient.</p>}
        {options.map(([Icon, label, action, row], i) => (
          <button
            key={row?.id ?? label}
            className="jump-result"
            data-selected={index === i}
            onClick={() => choose(i)}
          >
            {Icon ? (
              <Icon size={19} />
            ) : (
              <div className="mini-food">
                <Photo name={label} />
              </div>
            )}
            <span>{label}</span>
            {row && (row.available ? formatPrice(row.price) : "Sold out")}
            <ChevronRight size={16} />
          </button>
        ))}
      </dialog>
    </>
  );
}
