import {AudioMenu,Facts} from "./Mobile";
import {CardSlides} from "./Dishes";
import {cover} from "./Personal";
import { Account } from "./Discover";
import React, { useState } from "react";
import {
  TrendingUp, Info,
  Pause,
  Play,
  IceCreamBowl,
  MapPin,
  LogOut,
  Search,
  ChevronLeft,
  ChevronRight,
  Heart,
  Plus,
  Minus,
  Flame,
  Utensils,
  Coffee,
  Sunrise,
  Salad,
  Sandwich,
  LayoutGrid,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { formatPrice } from "./menu";
import { CartButton } from "./Cart";
import { sheets, localCover, canonical } from "./photos";
import { Theme, Guide } from "./Interactions";
import { badgeFor, shareLabel } from "./shares";
const photos = [
  "Idli Sambar",
  "Kanda Poha",
  "Kokum Sharbat",
  "Maharashtrian Thali",
  "Masala Chai",
  "Nashik Misal Pav",
  "Rajma Chawal",
  "Vada Pav",
];
const icons = {
  Breakfast: Sunrise,
  Drinks: Coffee,
  Meals: Utensils,
  Snacks: Sandwich,
  Desserts: IceCreamBowl,
};

const decoded = new Map();
function usePhoto(url) {
  const [ready, set] = useState("");
  React.useEffect(() => {
    let active = true;
    if (!decoded.has(url)) {
      const img = new Image();
      img.src = url;
      decoded.set(url, img.decode().catch(()=>{}));
    }
    decoded.get(url).then(()=>{if(active) set(url)});
    return () => {active = false};
  }, [url]);
  return ready === url ? "ready" : "pending";
}
export function Photo({name,hero=false,custom}){
  if(custom)return <div aria-hidden="true" className="photo square" style={{backgroundImage:"url("+custom+")",backgroundPosition:"center",backgroundSize:"cover"}}/>;
  return <DefaultPhoto name={name} hero={hero}/>;
}
function DefaultPhoto({ name, hero }) {
  name=canonical(name);
  const extra=localCover(name);
  const sheet = sheets.findIndex((names) => names.includes(name));
  const state = usePhoto(extra ? extra.src : sheet < 0 ? "/menu.webp" : sheet ? "/plates.webp" : "/bites.webp");
  if(extra)return <div className="photo square" aria-hidden="true" data-photo={state} style={{backgroundImage:"url("+extra.src+")",backgroundSize:"401% 401%",backgroundPosition:extra.position}}/>;
  if (sheet >= 0) {
    const pos = sheets[sheet].indexOf(name);
    return (
      <div
        aria-hidden="true"
        className="photo square" data-photo={state}
        style={{
          backgroundImage: "url(/" + (sheet ? "plates" : "bites") + ".webp)",
          backgroundSize: "406% 406%",
          backgroundPosition:
            ((pos % 4) * 100) / 3 +
            "% " +
            (Math.floor(pos / 4) * 100) / 3 +
            "%",
        }}
      />
    );
  }
  let n = photos.indexOf(name);
  if (n === 5 && hero) n = 8;
  if (n < 0)
    return (
      <div className="photo no-photo">
        <Salad size={50} />
      </div>
    );
  return (
    <div
      aria-hidden="true"
      className="photo" data-photo={state}
      style={{
        backgroundPosition: (n % 3) * 50 + "% " + Math.floor(n / 3) * 50 + "%",
      }}
    />
  );
}

export function Top({ logout, basket, children, account, role }) {
  return (
    <header className="site-head">
      <div className="inner">
        <div className="brand" role="img" aria-label="Smart Canteen">
          <img src="/canteen.svg" width="40" height="40" alt="" />
          <span>
            smart<em>canteen</em>
          </span>
        </div>
        <span className="location">
          <MapPin size={17} />
          MET Nashik
        </span>
        {children}
        <div className="actions">
          <Guide role={role} />
          <Theme />
          {basket?.enabled && <CartButton state={basket} />}
          {basket?.enabled ? (
            <Account {...account} />
          ) : (
            logout && (
              <button
                aria-label="Sign out"
                title="Sign out"
                className="exit"
                onClick={() => logout()}
              >
                <LogOut size={19} />
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
}

export function Featured({ items, basket, picksForYou = [] }) {
  const [slide, setSlide] = useState(0);
  const picks = picksForYou.length
    ? picksForYou
    : ["Nashik Misal Pav", "Maharashtrian Thali", "Kanda Poha"]
        .map((name) => items.find((row) => row.name === name && row.available))
        .filter(Boolean);
  const [paused, pause] = useState(
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const hero = React.useRef(null);
  React.useEffect(() => {
    if (paused || picks.length < 2) return;
    const timer = setInterval(() => {
      const el = hero.current;
      if (
        !el ||
        document.hidden ||
        document.documentElement.hasAttribute("data-theme-wipe") ||
        document.querySelector("dialog[open]") ||
        el.querySelector(":focus-visible") ||
        (matchMedia("(hover:hover)").matches && el.matches(":hover"))
      )
        return;
      if (el.getBoundingClientRect().bottom > 0)
        setSlide((i) => (i + 1) % picks.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [paused, picks.length, slide]);
  if (!picks.length) return null;
  const pos = slide % picks.length;
  const row = picks[pos];
  return (
    <section ref={hero} className="feature" aria-label="Featured dishes">
      <div className="feature-image" key={row.id}>
        <Photo custom={cover(row)} name={row.name} hero />
      </div>
      <div className="feature-text">
        <span className="feature-tag">
          <Flame fill="currentColor" size={16} />{" "}
          {picksForYou.length
            ? "For you · MET Nashik"
            : "Campus pick · MET Nashik"}
        </span>
        <h1>{row.name}</h1>
        <p>{row.description}</p>
        <div className="hero-actions">
          <button onClick={() => basket.add(row)} disabled={basket.busy}>
            <Plus size={17} /> Add for {formatPrice(row.price)}
          </button>
          {picks.length > 1 && (
            <div className="pages">
              {picks.map((item, i) => (
                <button
                  key={item.id}
                  aria-label={"Show " + item.name}
                  aria-pressed={pos === i}
                  onClick={() => setSlide(i)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
      {picks.length > 1 && (
        <div className="arrows">
          <button
            aria-label={
              paused ? "Play featured dishes" : "Pause featured dishes"
            }
            onClick={(e) => {
              pause(!paused);
              e.currentTarget.blur();
            }}
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
          <button
            aria-label="Previous pick"
            onClick={() => setSlide((pos + picks.length - 1) % picks.length)}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next pick"
            onClick={() => setSlide((pos + 1) % picks.length)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </section>
  );
}

export function SearchBox({ q, onSearch, quick }) {
  return (
    <div className="searchbox" data-query={!!q}>
      <button type="button" className="expand-search" aria-label="Focus menu search"
        onClick={e=>e.currentTarget.nextElementSibling.focus()}><Search size={19} /></button>
      <input
        aria-label="Search menu"
        onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault(); if(q) onSearch(""); else e.currentTarget.blur()}}}
        type="search"
        placeholder="Search dishes or ingredients"
        value={q}
        onChange={(e) => onSearch(e.target.value)}
      />
      <AudioMenu onSearch={onSearch} />
      {quick}
    </div>
  );
}

export function Filters({
  quick,
  categories,
  category,
  onCategory,
  onlySaved,
  onSaved,
  status,
  onStatus,
  load,
}) {
  return (
    <div className="filterbar">
      <div className="chips">
        {[{ id: "", name: "All" }, ...categories].map((c) => {
          const Icon = c.id === "" ? LayoutGrid : icons[c.name] || Utensils;
          return (
            <button
              key={c.id}
              onClick={() => onCategory(String(c.id))}
              aria-pressed={category === String(c.id)}
            >
              <Icon size={17} />
              {c.name}
            </button>
          );
        })}
      </div>
      <div className="filter-options">
        {quick}
        {onSaved && (
          <button
            aria-label="Favourites"
            aria-pressed={onlySaved}
            className="favfilter"
            title="Favourites"
            onClick={onSaved}
          >
            <Heart size={18} fill={onlySaved ? "currentColor" : "none"} />
          </button>
        )}
        <div className="picker">
          <SlidersHorizontal size={16} />
          <select
            aria-label="Availability"
            value={status}
            onChange={(e) => onStatus(e.target.value)}
          >
            <option value="">Availability</option>
            <option value="true">Available</option>
            <option value="false">Sold out</option>
          </select>
        </div>
        <button
          className="reload"
          aria-label="↻ Refresh"
          title="Refresh"
          onClick={load}
        >
          <RefreshCw size={17} />
        </button>
      </div>
    </div>
  );
}
export const FoodCard = React.memo(function FoodCard({
  row,
  category,
  basket,
  liked,
  onLike,
  children,
  unit, rule, share, line, onInfo,
}) {

  const id = row.id;

  const badge=badgeFor(rule,share);
  const quantity = line?.quantity ?? 0;
  function adjust(delta) {
    if (delta > 0) basket.add(row);
    else
      basket.change(
        quantity === 1 ? "DELETE" : "PUT",
        line,
        quantity === 1 ? undefined : { quantity: quantity - 1 },
        quantity === 1 ? "Removed from cart." : "Quantity updated.",
      );
  }
  return (
    <article className={"dish" + (!row.available ? " unavailable" : "")}>
      <a
        className="dish-link"
        aria-label={"Dish details for " + row.name}
        href={"#/items/" + id}
      >
        <div className="crop">
          <CardSlides key={row.name} row={row}><Photo custom={cover(row)} name={row.name} /></CardSlides>
          {badge && <span className="trend" title={badge==="Trending" ? "Share of today’s verified "+unit+" · IST" : badge}>
            <TrendingUp size={14}/>{badge==="Trending" ? shareLabel(share) : "Kitchen pick"}
            {badge==="Trending" && <span> today</span>}
          </span>}
        </div>
        <div className="dish-body">
          <div className="dish-meta">
            {category}
            <b className={row.available ? "available" : "sold"}>
              {row.available ? "Available" : "Sold out"}
            </b>
          </div>
          <h3>{row.name}</h3>
          <p>{row.description}</p>
          <Facts dish={row} rule={rule}/>
        </div>
      </a>
      <button className="card-info" aria-label={"Ingredients for "+row.name} onClick={()=>onInfo(id)}><Info size={17}/></button>
      {basket.enabled && (
        <button
          className="save-button"
          aria-label={"Favourite " + row.name}
          aria-pressed={liked}
          onClick={()=>onLike(id)}
        >
          <span className="liquid-heart" aria-hidden="true">
            <Heart size={20}/><Heart size={20} fill="currentColor"/>
          </span>
        </button>
      )}
      <div className="dish-bottom">
        <strong>{formatPrice(row.price)}</strong>
        {basket.enabled &&
          (quantity && row.available ? (
            <div className="stepper">
              <button
                disabled={basket.busy}
                aria-label={"Remove one " + row.name}
                onClick={() => adjust(-1)}
              >
                <Minus size={16} />
              </button>
              <span>{quantity}</span>
              <button
                disabled={basket.busy || quantity >= 20}
                aria-label={"Add one " + row.name}
                onClick={() => adjust(1)}
              >
                <Plus size={16} />
              </button>
            </div>
          ) : (
            <button
              className="add-dish"
              disabled={!row.available || basket.busy}
              aria-label="Add to cart"
              onClick={() => basket.add(row)}
            >
              Add <Plus size={16} />
            </button>
          ))}
      </div>
      {children}
    </article>
  );
});
