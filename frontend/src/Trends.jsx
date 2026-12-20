import {prep} from "./Mobile";
import React, {useState,useEffect} from "react";
import {TrendingUp} from "lucide-react";
import {request} from "./api";
import {orderPercentages, shareLabel, badgeFor} from "./shares";
import {ingredients} from "./ingredients";

const demo=import.meta.env.MODE==="demo";
const key="demo-dish-settings";
function read(items) {
  const tickets=Object.keys(localStorage).filter(k=>k.startsWith("demo-orders-"))
    .flatMap(k=>JSON.parse(localStorage.getItem(k)||"[]"));
  return {rules:JSON.parse(localStorage.getItem(key)||"{}"), shares:orderPercentages(tickets,items)};
}
export function useTrends(items, portions) {
  const [data,set]=useState(()=>demo ? read(items) : null);
  useEffect(()=>{
    if (!demo) return;
    const update=(event)=>{
      if(event?.type==="storage" && event.key && event.key!==key && !event.key.startsWith("demo-orders-"))return;
      const next=read(items);
      set(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
    };
    update();
    const timer=setInterval(update,15000);
    window.addEventListener("storage",update);
    window.addEventListener("dish-settings",update);
    return ()=>{clearInterval(timer);window.removeEventListener("storage",update);window.removeEventListener("dish-settings",update)};
  },[items]);
  return demo ? {...data,unit:"orders"} : {rules:{},shares:portions||{},unit:"portions",unavailable:!portions};
}
export function TrendSettings({token}) {
  const [items,set]=useState([]);
  const [id,select]=useState("");
  const [error,fail]=useState("");
  const {rules,shares}=useTrends(items);
  async function load() {
    try {set(await request("items",token));fail("")}
    catch {fail("Could not load items. Reopen to retry.")}
  }
  if(!demo || !["ADMIN","STAFF"].includes(token)) return null;
  const dish=items.find(d=>String(d.id)===id)||items[0];
  return <details className="trend-settings" onToggle={e=>{if(e.currentTarget.open)load()}}>
    <summary><TrendingUp size={18}/> Prep time, trending & ingredients</summary>
    {error && <p role="alert">{error}</p>}
    {dish && <>
      <label>Dish<select value={dish.id} onChange={e=>select(e.target.value)}>
        {items.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
      </select></label>
      <SettingsForm key={dish.id} dish={dish} rule={rules[dish.id]||{}} share={shares[dish.id]||0}/>
    </>}
  </details>
}
function SettingsForm({dish,rule,share}) {
  const [mode,choose]=useState(rule.mode||"auto"),[minimum,threshold]=useState(rule.minimum??10);
  const [text,edit]=useState(rule.ingredients??ingredients[dish.name]??"");
  const [notice,say]=useState("");
  function save(e) {
    e.preventDefault();
    try {
      const rules=JSON.parse(localStorage.getItem(key)||"{}");
      rules[dish.id]={...rules[dish.id],mode,minimum:Number(minimum),ingredients:text.trim()};
      localStorage.setItem(key,JSON.stringify(rules));
      window.dispatchEvent(new Event("dish-settings"));
      say("Saved for "+dish.name);
    }catch{say("Could not save. Check browser storage.")}
  }
  return <form onSubmit={save} onChange={()=>say("")}>
    <label className="prep-slider">Estimated prep time <b>{prep(dish,rule)} min</b><input aria-label="Preparation minutes" type="range" min="1" max="60" value={prep(dish,rule)} onChange={e=>{
      try{const rules=JSON.parse(localStorage.getItem(key)||"{}");rules[dish.id]={...rules[dish.id],minutes:+e.target.value};localStorage.setItem(key,JSON.stringify(rules));window.dispatchEvent(new Event("dish-settings"));}
      catch{say("Could not update preparation time.")}
    }}/><small>1 to 60 min · Updates instantly in this browser</small></label>
    <p>{shareLabel(share)} of today’s verified orders · {badgeFor({mode,minimum:Number(minimum)},share)||"No badge"}</p>
    <label>Show on menu<select value={mode} onChange={e=>choose(e.target.value)}>
      <option value="auto">Trending by order percentage</option>
      <option value="feature">Kitchen pick</option>
      <option value="hide">Hide trending</option>
    </select></label>
    {mode==="auto" && <label>Minimum order percentage<input type="number" min="1" max="100" required value={minimum} onChange={e=>threshold(e.target.value)}/></label>}
    <label>Main ingredients (comma separated)<textarea value={text} maxLength={350} rows={2} onChange={e=>edit(e.target.value)}/></label>
    <button className="primary">Save changes</button> <small role="status">{notice}</small>
  </form>
}
