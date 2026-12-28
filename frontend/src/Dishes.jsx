import {watchSlide} from "./carousel";
import React,{useEffect,useState,useRef} from "react";
import {sheets} from "./photos";
const other=["Idli Sambar","Kanda Poha","Kokum Sharbat","Maharashtrian Thali","Masala Chai","Nashik Misal Pav","Rajma Chawal","Vada Pav","Aloo Paratha"];
const albums=[...sheets,other];
function tile(src,pos,columns,rows){
  return {backgroundImage:"url(/"+src+".webp)",backgroundSize:columns*103+"% "+rows*103+"%",backgroundPosition:(pos%columns)*100/(columns-1)+"% "+Math.floor(pos/columns)*100/(rows-1)+"%"};
}
export function angles(name){
  const group=albums.findIndex(a=>a.includes(name));
  if(group<0)return [];
  const size=group===2?3:4;
  const pos=albums[group].indexOf(name);
  const half=group===2?Math.floor(pos/4):group;
  const cell=group===2?16+pos%4:pos;
  const views=[tile("dish-"+group,pos,size,size)];
  for(let i=0;i<3;i++)views.push(tile("view-"+(2*i+half),cell,4,5));
  if(name==="Aloo Paratha")views.push(tile("dish-2",8,3,3));
  return views;
}
const pending=new Map();
function preload(url){
  if(!pending.has(url)){
    const image=new Image();
    image.src=url;
    pending.set(url,image.decode().then(()=>true,()=>{pending.delete(url);return false}));
  }
  return pending.get(url);
}
export function CardSlides({row,children}){
  const images=React.useMemo(()=>row.photoId||row.photo?[]:angles(row.name),[row.name,row.photoId,row.photo]);
  const count=images.length+1;
  const ref=useRef(null),touch=useRef(null),block=useRef(false);
  const [index,set]=useState(0),[manual,hold]=useState(false);
  useEffect(()=>{
    if(count<2||manual||!window.IntersectionObserver)return;
    return watchSlide(ref.current,4800+(row.id%5)*670,()=>set(n=>(n+1)%count));
  },[count,manual,row.id]);
  function move(by){hold(true);set(n=>(n+by+count)%count)}
  const [ready,show]=useState(0);
  const target=index%count;
  const url=images[target-1]?.backgroundImage.slice(4,-1);
  useEffect(()=>{
    let live=true;
    if(!url)show(0);
    else preload(url).then(ok=>{if(live && ok)show(target)});
    return ()=>{live=false};
  },[target,url]);
  const current=ready%count;
  return <div ref={ref} className="card-slides" onDragStart={e=>e.preventDefault()}
    onPointerDown={e=>{block.current=false;touch.current=[e.clientX,e.clientY];e.currentTarget.setPointerCapture(e.pointerId)}}
    onPointerCancel={()=>touch.current=null}
    onPointerUp={e=>{
      if(touch.current===null||count<2)return;
      const [x,y]=touch.current;touch.current=null;
      const dx=x-e.clientX;
      if(Math.abs(dx)>26 && Math.abs(dx)>Math.abs(y-e.clientY)){block.current=true;move(dx>0?1:-1)}
    }}
    onClick={e=>{if(block.current){block.current=false;e.preventDefault();e.stopPropagation()}}}>
    {children}
    {current>0 && <div key={current} className="card-frame"><div className="photo square" style={images[current-1]}/></div>}
    {count>1 && <span className="photo-dots" aria-hidden="true">{Array.from({length:count},(_,i)=><i key={i} className={i===current?"lit":""}/>)}</span>}
  </div>
}
