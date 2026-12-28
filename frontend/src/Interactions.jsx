import React, { useRef, useState } from "react";
import { Info, X, Minus, Plus, Sun, Moon } from "lucide-react";
import { revealTheme } from "./themeWipe";

// Keep native taps and keyboard activation. Only horizontal drags take over.
export function useSlide(count, activate) {
  const gesture = useRef(null),
    block = useRef(false);
  const [preview, set] = useState(null);
  function stop() {
    gesture.current = null;
    set(null);
  }
  return [
    preview,
    {
      onPointerDown(e) {
        if (!e.isPrimary || e.button !== 0) return;
        block.current = false;
        gesture.current = {
          id: e.pointerId,
          x: e.clientX,
          rect: e.currentTarget.getBoundingClientRect(),
        };
      },
      onPointerMove(e) {
        const g = gesture.current;
        if (!g || g.id !== e.pointerId) return;
        if (!g.drag && Math.abs(e.clientX - g.x) < 7) return;
        if (!g.drag) e.currentTarget.setPointerCapture(e.pointerId);
        g.drag = true;
        const slot = Math.floor(
          ((e.clientX - g.rect.left) * count) / g.rect.width,
        );
        g.slot = Math.max(0, Math.min(count - 1, slot));
        set(g.slot);
      },
      onPointerCancel: stop,
      onLostPointerCapture(e) {
        if (e.target === e.currentTarget) stop();
      },
      onPointerUp(e) {
        const g = gesture.current;
        if (!g || g.id !== e.pointerId) return;
        stop();
        if (g.drag) {
          block.current = true;
          activate(g.slot, true);
        }
      },
      onClickCapture(e) {
        if (block.current && e.detail) {
          e.preventDefault();
          e.stopPropagation();
          block.current = false;
        }
      },
    },
  ];
}
export function Theme() {
  const [dark, set] = useState(
    document.documentElement.dataset.theme === "dark",
  );
  function change(i) {
    if (Boolean(i) === dark) return;
    const value = i ? "dark" : "light";
    const apply = () => {
      document.documentElement.dataset.theme = value;
      set(!!i);
      try {
        localStorage.setItem("canteen-theme", value);
      } catch {}
    };
    revealTheme(apply, i);
  }
  const [preview, handlers] = useSlide(2, change);
  return (
    <div
      {...handlers}
      className="themeButton mode-pair"
      data-dragging={preview !== null}
      role="group"
      aria-label="Appearance"
      style={{ "--slot": preview ?? Number(dark) }}
    >
      {[Sun, Moon].map((Icon, i) => (
        <button
          key={i}
          type="button"
          aria-label={i ? "Use dark mode" : "Use light mode"}
          aria-pressed={Number(dark) === i}
          onClick={() => change(i)}
        >
          <Icon size={17} />
        </button>
      ))}
    </div>
  );
}

export function Sizer() {
  const [size, set] = useState(() => {
    try {
      const saved = Number(localStorage.getItem("canteen-size-v18"));
      if ([1, 2, 3, 4, 5].includes(saved)) return saved;
      // The previous default was auto-saved as 1 even without user input.
      const previous = Number(localStorage.getItem("canteen-size-v17"));
      return [2, 3, 4, 5].includes(previous) ? previous : 5;
    } catch {
      return 5;
    }
  });
  React.useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.dishSize = size;
    try {
      localStorage.setItem("canteen-size-v18", String(size));
    } catch {}
    return () => delete root.dataset.dishSize;
  }, [size]);
  return (
    <div className="sizer" role="group" aria-label="Dish size">
      <button
        aria-label="Smaller dishes"
        disabled={size === 1}
        onClick={() => set(size - 1)}
      >
        <Minus size={15} />
      </button>
      <input
        type="range"
        aria-label="Dish card size"
        min="0"
        max="4"
        step="1"
        value={size-1}
        onChange={(e) => set(+e.target.value+1)}
        aria-valuetext={
          ["Smallest", "Small", "Default", "Large", "Largest"][size - 1]
        }
      />
      <button
        aria-label="Larger dishes"
        disabled={size === 5}
        onClick={() => set(size + 1)}
      >
        <Plus size={15} />
      </button>
    </div>
  );
}

const shopping = [
  [
    "Find a dish",
    "Search by dish name or ingredient. Tap the mic for sound controls or voice search on supported browsers. Swipe a dish photo to browse. Tap ⓘ for ingredients. Use Ctrl or ⌘ + K for shortcuts. Filter by category, veg, budget or availability. Clear filters to see the full menu.",
  ],
  [
    "Personalise your menu",
    "Use −, the slider or + to resize cards. Switch between grid and list. Tap the heart to save dishes. Choose an avatar in Profile. Saved items and layout preferences stay in this browser. The featured carousel uses your favourites and collected dishes. Use the pause button to stop it.",
  ],
  [
    "Read the trend badge",
    import.meta.env.MODE !== "demo" ? "The percentage shows the dish’s share of today’s verified portions in India, excluding cancellations." : "The percentage shows how many of today’s verified orders included this dish, counting each order once since midnight in India. Kitchen picks are selected manually. Cancelled orders are excluded. The demo uses orders in this browser.",
  ],
  [
    "Build your cart",
    "Tap a dish for details. Add it and adjust quantities with + and −. Open Cart from the header or bottom bar. Confirm price changes and remove unavailable items before review.",
  ],
  [
    "Choose pickup",
    "Review order lets you pick the earliest preparation or a break time in IST. Break times are targets. Pay early to allow preparation. A paused canteen keeps your cart and existing orders. Check My orders before retrying an interrupted checkout.",
  ],
  [
    "Pay for your order",
    import.meta.env.MODE === "demo"
      ? "Demo only. Simulate Razorpay without paying. Use made-up references for UPI. Never enter banking details or send money here."
      : "Choose Razorpay when available for automatic verification without a UTR. You can also pay at the counter or choose manual UPI. Scan the QR or open your UPI app, check the recipient and amount, then submit the 12-digit UTR. Wait for confirmation. If rejected, read the reason before paying again. Razorpay Test Mode is for testing only.",
  ],
  [
    "Confirm cash",
    "Choose Pay at counter. After handing over cash, ask for the code and enter it within five minutes. If it expires, ask at the counter for a replacement. This code is separate from pickup.",
  ],
  [
    "Collect your food",
    "Check the bell or My orders for updates. When Ready appears, open the order and tap Show pickup QR. Present the QR or the 16-character code at the counter. It lasts five minutes. Replacing it invalidates the previous pass.",
  ],
  [
    "Cancellations & refunds",
    "You can cancel eligible unpaid orders in order details. Once paid, ask at the counter before preparation starts. Wait for any payment review to finish. Track refunds from Profile → My refunds.",
  ],
  [
    "Receipts, reorders & ratings",
    "Open a verified order for a printable receipt or PDF. Reorder uses current prices and availability. After collection, tap a star on each dish to give or edit your private rating.",
  ],
  [
    "Shortcuts & appearance",
    "Swipe across the bottom tabs and release to open one, or just tap. Tap or slide between the sun and moon for light and dark mode. Profile lets you change the display name, desktop cursor or sign out.",
  ],
];
const staff = [
  [
    "Manage service",
    "Pause orders to stop new checkouts. Existing orders still need attention. Resume when service is available. Expand portion totals to plan immediate and upcoming preparation.",
  ],
  [
    "Cash and UPI",
    "Refresh payments. Count the full cash amount before issuing a code. Tell the customer to enter it within five minutes. For UPI, match the successful credit, exact amount and UTR against the receiving account. Reject mismatches with a clear reason.",
  ],
  [
    "Work the queue",
    "Only verified orders enter the queue. Check the reference and quantities before accepting. For scheduled orders, start preparing from 15 minutes before the target. Mark ready once all items are packed.",
  ],
  [
    "Hand over food",
    "Open Scan pickup pass. Scan the QR or enter the 16 characters. Check the reference and portions before confirming collection once. For an expired pass request a new one. Never hand out an already collected order.",
  ],
  [
    "Cancel & refund",
    "Cancel paid orders only before preparation. Check Refunds. Return the actual amount before recording the cash receipt number or UPI refund UTR. For online refunds check provider status before retrying.",
  ],
];
const admin = [
  [
    "Manage categories",
    "Use Add category to create a menu section. Edit its name with the category control. Move or delete its dishes before removing a category.",
  ],
  [
    "Publish a dish",
    "Choose Add item. Enter the dish name, description, category and price. Verify vegetarian status and availability before saving. Use search and filters to find the published item.",
  ],
  [
    "Maintain the menu",
    "Edit a dish to correct its details. Mark temporary stock-outs unavailable. Refresh and review the latest version if another edit conflicts. Delete only when the dish is permanently removed.",
  ],
];
export function Guide({ role }) {
  const ref = useRef(null);
  const sections =
    role === "STAFF"
      ? staff
      : role === "ADMIN"
        ? admin
        : role
          ? shopping
          : [
              [
                "Access your account",
                "Sign in with your email and password. New customers can create an account. Choose your own role. Use only dummy details in demo mode.",
              ],
            ];
  const title =
    role === "STAFF"
      ? "Kitchen guide"
      : role === "ADMIN"
        ? "Admin guide"
        : role
          ? "Customer guide"
          : "Getting started";
  return (
    <>
      <button
        className="info-trigger"
        aria-label="How to use Smart Canteen"
        onClick={() => {
          ref.current.showModal();
          ref.current.scrollTop = 0;
        }}
      >
        <Info size={19} />
      </button>
      <dialog className="how-guide" ref={ref} aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close guide" onClick={() => ref.current.close()}>
            <X size={18} />
          </button>
        </header>
        {sections.map(([name, body], i) => (
          <details key={name} open={i === 0}>
            <summary>{name}</summary>
            <p>{body}</p>
          </details>
        ))}
        {role === "STUDENT" && (
          <details>
            <summary>Student rewards</summary>
            <p>
              Three verified pickups unlock ₹10 off an order of ₹50 or more.
              Check the gift icon, then apply CAMPUS10 during review. A
              cancellation restores the coupon.
            </p>
          </details>
        )}
      </dialog>
    </>
  );
}

// Native dialogs keep their focus trap, Escape handling and return focus.
export function MenuMotion() {
  React.useEffect(()=>{
    let trigger;
    const opening = new WeakMap();
    function remember(e) {
      trigger = e.target.closest("button,a,summary");
    }
    function reveal(e) {
      const panel = e.target;
      if (e.newState !== "open" || !panel.matches("dialog") ||
          matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const source = trigger?.isConnected ? trigger : document.activeElement;
      const from = source?.getBoundingClientRect();
      if (!from?.width || source === document.body) return;
      // Only one transform may own the dialog during entry.
      opening.get(panel)?.cancel();
      panel.classList.add("from-trigger");
      requestAnimationFrame(()=>{
        if(!panel.open) {panel.classList.remove("from-trigger");return;}
        const box = panel.getBoundingClientRect();
        const dx = from.left + from.width/2 - box.left - box.width/2;
        const dy = from.top + from.height/2 - box.top - box.height/2;
        const animation=panel.animate([
          {transform:'translate('+dx+'px,'+dy+'px) scale(.12)',opacity:0},
          {transform:'translate(0,0) scale(1.01)',opacity:1,offset:.78},
          {transform:'none',opacity:1}
        ],{duration:320,easing:'cubic-bezier(.2,.78,.24,1)'});
        opening.set(panel,animation);
        panel.addEventListener("close",()=>{
          animation.cancel();
          panel.classList.remove("from-trigger");
        },{once:true});
      });
    }
    let down=null;
    function outside(e){
      if(!(e.target instanceof HTMLDialogElement)||e.target.matches(".dish-popup"))return null;
      const r=e.target.getBoundingClientRect();
      return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom ? e.target : null;
    }
    function start(e){down=outside(e)}
    function dismiss(e){
      const panel=outside(e);
      if(panel && panel===down && panel.open){
        if(panel.requestClose)panel.requestClose();
        else if(panel.dispatchEvent(new Event("cancel",{cancelable:true})))panel.close();
      }
      down=null;
    }
    document.addEventListener("pointerdown",start,true);
    document.addEventListener("click",dismiss,true);
    document.addEventListener("click",remember,true);
    document.addEventListener("pointerdown",remember,true);
    document.addEventListener("beforetoggle",reveal,true);
    return ()=>{
      document.removeEventListener("pointerdown",start,true);
      document.removeEventListener("click",dismiss,true);
      document.removeEventListener("click",remember,true);
      document.removeEventListener("pointerdown",remember,true);
      document.removeEventListener("beforetoggle",reveal,true);
    }
  },[]);
  return null;
}
