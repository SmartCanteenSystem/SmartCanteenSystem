import React,{useState,useEffect,useRef} from "react";
import {Mic,Volume2,VolumeX,X,Clock3,Shuffle} from "lucide-react";

function read(key, fallback) {
  try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
const defaults={on:true,volume:20,hz:520};
let context;
function tone(prefs,ratio=1){
  if(!prefs.on||!prefs.volume)return;
  try{
    context??=new (window.AudioContext||window.webkitAudioContext)();
    if(context.state==="suspended")context.resume().catch(()=>{});
    const osc=context.createOscillator(),gain=context.createGain(),t=context.currentTime;
    osc.frequency.setValueAtTime(prefs.hz*ratio,t);
    osc.frequency.exponentialRampToValueAtTime(prefs.hz*ratio*1.22,t+.08);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(prefs.volume*.0013,t+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,t+.12);
    osc.connect(gain).connect(context.destination);osc.start(t);osc.stop(t+.13);
  }catch{}
}
export function AppSounds(){
  useEffect(()=>{
    function play(e){
      const b=e.target.closest("button,a,summary");
      if(!b||b.disabled||b.closest(".audio-panel")||!e.isTrusted)return;
      tone(read("sc-audio",defaults),b.matches(".save-button,.add-dish,.primary")?1.3:b.closest(".mode-pair") ? 0.7 : 1);
    }
    document.addEventListener("click",play,true);
    return ()=>document.removeEventListener("click",play,true);
  },[]);
  return null;
}
export function AudioMenu({onSearch}){
  const ref=useRef(null),mic=useRef(null);
  const [prefs,set]=useState(()=>read("sc-audio",defaults));
  const [listening,listen]=useState(false),[note,say]=useState("");
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  useEffect(()=>()=>mic.current?.abort(),[]);
  function update(change,sample=true){
    const next={...prefs,...change};set(next);save("sc-audio",next);if(sample)tone(next);
  }
  function voice(){
    if(listening){mic.current?.stop();return}
    say("");
    try{
      const v=new Speech();mic.current=v;v.lang="en-IN";
      v.onresult=e=>{if(mic.current!==v)return;onSearch(e.results[0][0].transcript.trim().replace(/[.?!]$/,""));ref.current.close()};
      v.onend=()=>{if(mic.current===v)listen(false)};
      v.onerror=()=>{if(mic.current===v){listen(false);say("Check microphone access or type your search.")}};
      v.start();listen(true);
    }catch{say("Voice search is unavailable. Type your search.")}
  }
  return <>
    <button className="mic" type="button" aria-label="Voice search and sounds" aria-haspopup="dialog" onClick={()=>ref.current.showModal()}><Mic size={19}/></button>
    <dialog ref={ref} className="audio-panel" aria-label="Voice and sounds" onClose={()=>{const v=mic.current;mic.current=null;v?.abort();listen(false);say("")}}>
      <div className="sheet-head"><h2>Voice & sounds</h2><button aria-label="Close sounds" onClick={()=>ref.current.close()}><X size={19}/></button></div>
      {Speech?<button className="primary speak" aria-pressed={listening} onClick={voice}><Mic size={18}/>{listening?"Listening… Tap to stop":"Search by voice"}</button>:<p>Voice search isn’t supported here. Try typing a dish name.</p>}
      <p role="status">{note}</p>
      <button className="sound-switch" role="switch" aria-checked={prefs.on} onClick={()=>update({on:!prefs.on})}>{prefs.on?<Volume2 size={19}/>:<VolumeX size={19}/>} App sounds <b>{prefs.on?"On":"Off"}</b></button>
      {[[ "volume","Volume",0,100,"%" ],["hz","Pitch",180,1100," Hz"]].map(([id,label,min,max,unit])=><label key={id}>{label}<b>{prefs[id]}{unit}</b>
        <input type="range" min={min} max={max} step={id==="hz"?10:1} disabled={!prefs.on} value={prefs[id]} onChange={e=>update({[id]:+e.target.value},false)} onPointerUp={()=>tone(prefs)} onKeyUp={()=>tone(prefs)}/>
      </label>)}
      <button disabled={!prefs.on} onClick={()=>tone(prefs)}>Test sound</button>
    </dialog>
  </>;
}

const lines=[
"Aaj kya khaane ka plan hai?","Kaise ho, kuch khaaya?","Chai pe charcha karein?","Break mila? Kuch tasty ho jaaye!","Aaj kuch naya try karein?",
"Poha ya paratha?","Doston ke saath kya share karoge?","Aaj ka mood, meetha ya teekha?","Lecture kaisa raha?","Chhoti si coffee break?",
"Kuch thanda chalega?","Kya haal chaal, foodie?","Nashta ho gaya?","Aaj lunch mein kya loge?","Apni favourite dish yaad aayi?",
"Misal pav ka mood hai?","Kuch crunchy ho jaaye?","Dosa ya idli, kya pasand hai?","Aaj treat kiski hai?","Ek plate momos share karein?",
"Aaj ki craving kya hai?","Padhai ke beech ek bite?","Kuch halka khaana hai?","Mast si lassi chalegi?","Aaj ka din kaisa jaa raha hai?",
"Pizza ke liye jagah hai?","Garma garam chai chalegi?","Aaj ka comfort food kya hai?","Canteen gang aa gayi?","Coding break mein kya loge?",
"Thodi bhookh ya full meal?","Dahi papdi ya pani puri?","Aaj ka favourite kaunsa hai?","Thali wala mood hai kya?","Ek samosa aur chai?",
"Lab ke baad kya khaoge?","Aaj dessert pehle ho jaaye?","Vada pav ya sandwich?","Kuch chatpata dhoondh rahe ho?","Break ka kya scene hai?",
"Cold coffee ka mann hai?","Aaj ka snack partner kaun hai?","Fries ke saath kya loge?","Kuch desi ho jaaye?","Aaj ka special try karoge?",
"Ek bowl khichdi chalegi?","Chalo, kuch badhiya khaate hain!","Aaj kis dish ki yaad aayi?","Kuch share karna hai ya solo?","Aaj ka plan, chai ya coffee?"
];
function nextLine(){
  const bag=read("sc-greetings",[]);
  if(!bag.length){
    for(let i=0;i<lines.length;i++)bag.splice(Math.floor(Math.random()*(i+1)),0,i);
    if(bag.at(-1)===read("sc-last",-1))bag.reverse();
  }
  const id=bag.pop();save("sc-last",id);save("sc-greetings",bag);return lines[id];
}
import {greeting} from "./greeting";
export function Greeting({name}){
  const [now,tick]=useState(()=>new Date());
  useEffect(()=>{const timer=setInterval(()=>tick(new Date()),60000);return ()=>clearInterval(timer)},[]);
  const [line,set]=useState(nextLine);
  return <button className="greeting" title="Next greeting" onClick={()=>set(nextLine())}><span key={line}><strong>{greeting(name,now)}</strong><small>{line}</small></span><Shuffle size={14}/></button>
}
export const names=["Momo","Kai","Pip","Mochi","Yuki","Ren","Kiwi","Kitsu","Bun"];
export function portrait(i){return {backgroundImage:"url(/friends.webp)",backgroundSize:"305% 305%",backgroundPosition:(i%3)*50+"% "+Math.floor(i/3)*50+"%"}}
export function useAvatar(key,initial=3){
  const [id,set]=useState(()=>read("sc-face-"+key,initial));
  const picker=<details className="faces"><summary>Choose avatar</summary><div>{names.map((name,i)=><button key={name} title={name} aria-label={name} aria-pressed={id===i} style={portrait(i)} onClick={()=>{set(i);save("sc-face-"+key,i)}}/>)}</div></details>;
  return [portrait(id),picker];
}
import {prep} from "./prep.js";
export {prep};
export function Facts({dish,rule}){
  return <div className="dish-facts">
    {dish.vegetarian===true&&<span className="pure"><i/>Pure veg</span>}
    {dish.available&&<span title="Estimated preparation time"><Clock3 size={13}/>~{prep(dish,rule)} min</span>}
  </div>
}
