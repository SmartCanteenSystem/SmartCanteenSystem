import { Photo } from "./Storefront";
import React, { useEffect, useRef, useState } from "react";
import { request } from "./api";
import { formatPrice } from "./menu";

import {X,Heart,ChevronLeft,ChevronRight,Info,ShoppingBag,Plus,Minus,TrendingUp,Pause,Play} from "lucide-react";
import {badgeFor,shareLabel} from "./shares";
import {sheets} from "./photos";
import {ingredients} from "./ingredients";

export function DishDialog({ id, token, logout, onClose, basket, liked, onLike, trends }) {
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
  const startOutside=useRef(false);
  function outside(e) {
    const box=e.currentTarget.getBoundingClientRect();
    return e.target===e.currentTarget && (e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom);
  }
  const rule=trends.rules[id];
  const share=trends.shares[id]||0;
  const badge=badgeFor(rule,share);
  const recipe=rule?.ingredients ?? ingredients[dish?.name];
  const [info,show]=useState(false);
  const [changed,mark]=useState(false);
  const line=basket.cart?.lines.find(l=>l.itemId===dish?.id);
  function adjust(delta){
    mark(true);
    if(delta>0) return basket.add(dish);
    const remove=line.quantity===1;
    return basket.change(remove?"DELETE":"PUT",line,remove?undefined:{quantity:line.quantity-1},remove?"Removed from cart.":"Quantity updated.");
  }
  return <dialog ref={dialog} className="dish-popup" aria-labelledby="dish-title"
      onPointerDown={e=>{startOutside.current=outside(e)}}
      onClick={e=>{if(startOutside.current && outside(e))onClose()}}
      onCancel={onClose}>
    <div className="dish-shell">
      <div className="photo-tools">
        {basket.enabled && dish && <button aria-label={liked?"Remove from favourites":"Add to favourites"} aria-pressed={liked} onClick={onLike}>
          <span className="liquid-heart" aria-hidden="true"><Heart size={20}/><Heart size={20} fill="currentColor"/></span>
        </button>}
        <button autoFocus aria-label="Close dish details" onClick={onClose}><X size={21}/></button>
      </div>
      {dish && <Gallery key={dish.name} name={dish.name}/>}
      <div className="dish-copy">
        {dish && <div className="dish-status">
          <span className={dish.available?"available":"sold"}>{dish.available?"Available":"Sold out"}</span>
          {!trends.unavailable && rule?.mode!=="hide" && <span className="dish-percent">
            <TrendingUp size={15}/>{badge && <b>{badge} · </b>}{shareLabel(share)} of today’s {trends.unit}
          </span>}
        </div>}
        <h2 id="dish-title">{dish?.name ?? {loading:"Loading dish…",removed:"This dish is no longer on the menu",offline:"Couldn’t load this dish"}[state]}</h2>
        {dish && <>
          <p>{dish.description}</p>
          <button className="info-link" aria-expanded={info} aria-controls="recipe" onClick={()=>{show(!info);if(!info)requestAnimationFrame(()=>document.getElementById("recipe")?.scrollIntoView({block:"nearest"}))}}><Info size={16}/> Main ingredients</button>
          <div id="recipe" hidden={!info}>
            {recipe && <div>{recipe.split(",").map(s=>s.trim()).filter(Boolean).map((s,i)=><span key={i}>{s}</span>)}</div>}
            <small>{recipe ? "Sample recipe. Check with the kitchen for allergies." : "Ask the kitchen for ingredients."}</small>
          </div>
        </>}
        {state==="offline" && <button onClick={()=>{setResult({state:"loading"});retry(n=>n+1)}}>Retry</button>}
        {changed && basket.error && <p role="alert">{basket.error}</p>}
      </div>
      <footer className="dish-actions">
        {dish && <strong>{formatPrice(dish.price)}</strong>}
        {basket.enabled && dish ? line ? <>
          <div className="dish-count">
            <button disabled={basket.busy} aria-label="Remove one" onClick={()=>adjust(-1)}><Minus size={17}/></button>
            <b aria-live="polite">{line.quantity}</b>
            <button disabled={!dish.available||basket.busy||line.quantity>=20} aria-label="Add one" onClick={()=>adjust(1)}><Plus size={17}/></button>
          </div>
          <button className="primary" onClick={()=>{onClose();basket.openCart()}}>View cart</button>
        </> : <button className="primary" disabled={!dish.available||basket.busy} onClick={()=>adjust(1)}><ShoppingBag size={18}/>{dish.available?"Add to cart":"Sold out"}</button>
        : <button className="primary" onClick={onClose}>Back to menu</button>}
      </footer>
    </div>
  </dialog>
}

const albums=[...sheets,["Idli Sambar","Kanda Poha","Kokum Sharbat","Maharashtrian Thali","Masala Chai","Nashik Misal Pav","Rajma Chawal","Vada Pav","Aloo Paratha"]];
function Gallery({name}){
  const [index,set]=useState(0);
  const [paused,pause]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
  const x=useRef(null);
  const images=albums.flatMap((sheet,i)=>{
    const pos=sheet.indexOf(name);
    if(pos<0)return [];
    const size=Math.sqrt(sheet.length);
    return [<div key={i} className="photo square" style={{backgroundImage:"url(/dish-"+i+".webp)",backgroundSize:size*103+"% "+size*103+"%",backgroundPosition:(pos%size)*100/(size-1)+"% "+Math.floor(pos/size)*100/(size-1)+"%"}}/>];
  });
  images.splice(1,0,<Photo key="menu" name={name}/>);
  const n=images.length;
  function go(step){pause(true);set(i=>(i+step+n)%n)}
  useEffect(()=>{
    if(paused||n<2)return;
    const timer=setInterval(()=>{if(!document.hidden)set(i=>(i+1)%n)},4800);
    return ()=>clearInterval(timer);
  },[paused,n]);
  return <div className="dish-gallery" aria-label={name+" photos"} role="region"
    onKeyDown={e=>{if(e.key==="ArrowLeft")go(-1);if(e.key==="ArrowRight")go(1)}}>
    <div className="slide-track" style={{transform:"translateX(-"+index*100+"%)"}}
      onPointerDown={e=>{x.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerCancel={()=>x.current=null}
      onPointerUp={e=>{if(x.current!==null&&Math.abs(x.current-e.clientX)>35)go(x.current>e.clientX?1:-1);x.current=null}}>
      {images.map((image,i)=><div key={i} className="dish-slide" aria-hidden={index!==i}>{image}</div>)}
    </div>
    {n>1 && <>
      <button aria-label="Previous photo" onClick={()=>go(-1)}><ChevronLeft size={20}/></button>
      <button aria-label="Next photo" onClick={()=>go(1)}><ChevronRight size={20}/></button>
      <button className="slide-progress" aria-label={paused?"Play slideshow":"Pause slideshow"} onClick={()=>pause(!paused)}>
        {paused?<Play size={12}/>:<Pause size={12}/>} {index+1} / {n}
      </button>
    </>}
  </div>
}
