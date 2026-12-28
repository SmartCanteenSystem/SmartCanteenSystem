import React,{useState} from "react";
import {request} from "./api";
import "./reviews.css";

export function WriteReview({line,id,token}) {
  const [body,set]=useState(""), [state,status]=useState("");
  if(line.reviewed||state==="saved") return <small role="status">Review submitted</small>;
  async function publish(){
    status("busy");
    try{
      await request("orders/"+id+"/reviews/"+line.lineId,token,"POST",{message:body.trim()});
      status("saved");
    }catch{status("error")}
  }
  return <details className="food-reviews">
    <summary>Write a public review</summary>
    <p>Honest criticism is welcome. Leave out personal details. After 3 separate reports, an admin may confirm abuse, spam or a privacy violation and add ₹1–₹500 to your next order.</p>
    <textarea aria-label="Dish review" placeholder="How was the taste, portion or freshness?" maxLength={400} value={body} onChange={e=>set(e.target.value)}/>
    <div><button type="button" className="primary" disabled={!body.trim()||state==="busy"} onClick={publish}>Publish review</button> {body.length}/400</div>
    {state==="error"&&<p role="alert">Could not publish. Reopen the order to check if a review already exists.</p>}
  </details>
}
function Decision({row,act,busy}){
  const [amount,set]=useState("");
  return <>
    <p>Abuse {row.abuse} · Spam {row.spam} · Privacy {row.privacy}</p>
    <button type="button" disabled={busy} onClick={()=>act({remove:false})}>Restore without penalty</button>
    <label>Next order penalty (₹1–₹500)
      <input inputMode="numeric" value={amount} placeholder="Whole rupees" onChange={e=>set(e.target.value)}/>
    </label>
    <button type="button" disabled={busy||!(/^[1-9]\d{0,2}$/.test(amount)&&Number(amount)<=500)}
      onClick={()=>{if(confirm("Remove this review and add ₹"+amount+" to the author's next order?"))act({remove:true,amount:Number(amount)})}}>Remove &amp; apply penalty</button>
  </>
}
function Report({act,busy}){
  const [reason,set]=useState("");
  return <details><summary>Report</summary>
    <select aria-label="Report reason" value={reason} onChange={e=>set(e.target.value)}>
      <option value="">Choose a reason</option><option value="ABUSE">Abuse</option>
      <option value="SPAM">Spam</option><option value="PRIVACY">Personal information</option>
    </select>
    <button type="button" disabled={!reason||busy} onClick={()=>act({reason})}>Send report</button>
  </details>
}
export function Reviews({token,dish,admin=false}){
  const [rows,show]=useState([]),[busy,wait]=useState(false),[note,say]=useState("");
  const path=admin?"admin/reviews":"orders/dishes/"+dish+"/reviews";
  async function load(id,body){
    if(busy)return;
    wait(true);say("");
    try{
      if(id) {
        await request(admin?path+"/"+id:"orders/reviews/"+id+"/report",token,"POST",body);
        say(admin?(body.remove?"Review removed · ₹"+body.amount+" pending":"Review restored"):"Report sent");
      }
      show(await request(path,token));
    }catch{say("Could not update reviews. Refresh to check the latest status.")}
    finally{wait(false)}
  }
  return <details className="food-reviews" onToggle={e=>{if(e.target===e.currentTarget&&e.currentTarget.open)load()}}>
    <summary>{admin?"Reported dish reviews":"Customer reviews"}</summary>
    <p>{admin?"Only confirm policy violations. A negative rating alone is allowed.":"Latest reviews from verified pickups. Leave yours in My orders after pickup."}</p>
    <button type="button" disabled={busy} onClick={()=>load()}>{busy?"Loading…":"Refresh"}</button>
    <span role="status"> {note||(!busy&&!rows.length?(admin?"No pending reports":"No reviews yet"):"")}</span>
    {rows.map(row=>{
      const props={row,busy,act:body=>load(row.id,body)};
      return <article key={row.id}>
        <strong>{admin?row.dish:row.mine?"Your review":"Verified pickup"} {row.stars&&" · ★ "+row.stars+"/5"}</strong>
        <p dir="auto">{row.message}</p>
        {admin?<Decision {...props}/>:row.mine||row.restored?null:row.reported?<small>Reported</small>:<Report {...props}/>}
      </article>
    })}
  </details>
}
