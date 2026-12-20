import React, { useLayoutEffect, useRef } from "react";

// Keep DOM and keyboard order. Share the spare height between photos,
// leaving each card's text, price and actions at natural height.
export function PinBoard({children, busy=false}) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const board = ref.current;
    const cards = Array.from(board.children);
    function balance() {
      const root = document.documentElement;
      if (root.classList.contains("compact-menu")) return;
      // Drop old column placements before measuring a smaller grid.
      board.removeAttribute("data-balanced");
      const css = getComputedStyle(board);
      const count = css.gridTemplateColumns.split(" ").length;
      const gap = parseFloat(css.columnGap);
      const ratio = Number(css.getPropertyValue("--ratio")) || 1.2;
      const tracks = Array.from({length:count}, () => ({total:0, pins:[]}));
      const factors = [1.12, .84, 1.04, .91, 1.2, .88, .98];
      cards.forEach((card,i) => {
        const track = tracks[i % count];
        const text = Array.from(card.querySelectorAll(".dish-body,.dish-bottom,.tools"))
          .reduce((sum, el) => sum + el.offsetHeight,0);
        const photo = card.clientWidth / ratio * (count === 1 ? 1 : factors[(i + Math.floor(i/count)) % factors.length]);
        track.pins.push({card,text,photo});
        track.total += text + photo + gap;
      });
      const end = Math.max(...tracks.map(t=>t.total));
      tracks.forEach(({pins,total}, col) => {
        let top = 0;
        pins.forEach(({card,text,photo}, i) => {
          const bottom = i === pins.length-1 ? Math.round(end-gap) :
            Math.round(top + text + photo + (end-total)/pins.length);
          card.style.setProperty("--column",col+1);
          card.style.setProperty("--offset",top+"px");
          card.style.setProperty("--pin-height",bottom-top+"px");
          top = bottom + gap;
        });
      });
      board.dataset.balanced = "";
    }
    const observer = new ResizeObserver(balance);
    observer.observe(board);
    board.querySelectorAll(".dish-body,.dish-bottom,.tools").forEach(el=>observer.observe(el));
    const prefs = new MutationObserver(balance);
    prefs.observe(document.documentElement,{attributeFilter:["class","data-dish-size"]});
    balance();
    return () => {observer.disconnect(); prefs.disconnect()};
  }, [children]);
  return <section ref={ref} className="catalog pins" aria-busy={busy} aria-label={busy?"Loading menu":"Dishes"}>{children}</section>
}

export function MenuSkeleton(){
  return <PinBoard busy>{Array.from({length:8},(_,i)=>
    <article key={i} className="dish placeholder" aria-hidden="true">
      <div className="dish-link"><div className="crop"/><div className="dish-body"><i/><i/><i/></div></div>
      <div className="dish-bottom"><i/><i/></div>
    </article>)}</PinBoard>
}
