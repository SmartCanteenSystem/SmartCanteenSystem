import {Photo} from "./Storefront";
import React,{useRef,useState} from "react";
import {Camera,MessageSquareText,Send,Check,X} from "lucide-react";
import {request} from "./api";
import "./personal.css";

export function PhotoEditor({row,photo,onPhoto,working,onWorking}){
  const [error,setError]=useState("");
  const src=photo===undefined?cover(row):photo;
  async function read(e){
    const file=e.target.files[0];e.target.value="";
    if(!file)return;
    setError("");onWorking(true);
    let bitmap;
    try{
      if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024)
        throw Error("Choose a JPG, PNG or WebP up to 5 MB.");
      bitmap=await createImageBitmap(file);
      const canvas=document.createElement("canvas");
      const side=Math.min(bitmap.width,bitmap.height);
      canvas.width=canvas.height=Math.min(800,side);
      canvas.getContext("2d").drawImage(bitmap,(bitmap.width-side)/2,(bitmap.height-side)/2,side,side,0,0,canvas.width,canvas.height);
      const encoded=canvas.toDataURL("image/jpeg",0.81);
      if(encoded.length>650000)throw Error("Please choose a smaller photo.");
      onPhoto(encoded);
    }catch(err){setError(err.name==="Error"?err.message:"Could not read that image. Try another photo.")}
    finally{bitmap?.close();onWorking(false)}
  }
  return <div className="upload-box">
    {src?<img src={src} alt="Dish cover preview"/>:row?.name?<div style={{width:64,height:64,overflow:"hidden",borderRadius:12}}><Photo name={row.name}/></div>:<Camera size={26}/>}
    <div><strong>Dish photo</strong><small>JPG, PNG or WebP · 5 MB max</small>
    <label className="file-choice">{working?"Preparing…":src?"Replace photo":"Upload photo"}
    <input disabled={working} type="file" accept="image/jpeg,image/webp,image/png" onChange={read}/></label>
    {src&&<button type="button" className="link" disabled={working} onClick={()=>onPhoto("")}>Remove</button>}
    {error&&<p role="alert">{error}</p>}</div>
  </div>
}
export function cover(row){
  if(row.photo?.startsWith("data:image/jpeg;base64,"))return row.photo;
  return row.photoId?"/api/photos/"+row.photoId:null;
}

export function Feedback({token,admin}){
  const dialog=useRef(null);
  const [items,setItems]=useState([]),[body,setBody]=useState(""),[busy,wait]=useState(false),
    [error,report]=useState(""),[saved,done]=useState(false),[loaded,ready]=useState(false);
  async function open(){
    dialog.current.showModal();wait(true);report("");done(false);ready(false);
    try{
      const rows=await request(admin?"admin/feedback":"orders/feedback",token);
      setItems(rows);setBody(rows[0]?.message||"");ready(true);
    }catch(e){report(e.message)}finally{wait(false)}
  }
  async function save(e){
    e.preventDefault(); if(!body.trim()||busy||!loaded)return;
    wait(true);report("");
    try{
      const row=await request("orders/feedback",token,"PUT",{message:body.trim()});
      setItems([row]);setBody(row.message);done(true);
    }catch(e){report(e.message)}finally{wait(false)}
  }
  return <>
    <button className="review-trigger" onClick={open}><MessageSquareText size={17}/>{admin?"Customer feedback":"Feedback"}</button>
    <dialog className="review-dialog" aria-label="Canteen feedback" ref={dialog} onCancel={e=>{if(busy)e.preventDefault()}}>
      <div className="review-title"><h2>{admin?"Customer feedback":"How was your visit?"}</h2>
      <button className="close-x" disabled={busy} aria-label="Close feedback" onClick={()=>dialog.current.close()}><X size={20}/></button></div>
      {error&&<p role="alert">{error}</p>}
      {!loaded? <p role="status">{busy?"Loading…":"Close and reopen to retry."}</p>:admin?
        <div>{!items.length&&<p>No feedback yet.</p>}{items.map(row=>
          <div className="review-note" key={row.id}><strong>{row.name||"Customer"}</strong>
          <small>{new Date(row.updated).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST</small><p>{row.message}</p></div>)}</div>:
        <form onSubmit={save}>
          <p>Share a suggestion or tell us what you loved. Only you and the canteen admin can read it.</p>
          <label>Your feedback<textarea autoFocus required rows={5} maxLength={500} placeholder="The misal was great! Could we get a milder option?" value={body}
             onChange={e=>{setBody(e.target.value);done(false)}}/></label>
          <small>{body.length} / 500</small>
          {saved&&<p className="saved-note" role="status"><Check size={16}/> Feedback saved. Thank you!</p>}
          <button className="primary w-full mt-4" disabled={!body.trim()||busy||body.trim()===items[0]?.message}>
            <Send size={16}/> {busy?"Saving…":items.length?"Update feedback":"Send feedback"}</button>
        </form>}
    </dialog>
  </>
}
