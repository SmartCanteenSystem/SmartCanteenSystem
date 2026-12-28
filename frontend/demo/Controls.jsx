import {sampleCase} from "./reviews";
import {resetPreview,customerSession} from "./previewSession";
import React from "react";
import { sampleRewards } from "./demoCampus";
import "./controls.css";
export default function Controls({ session, setSession, logout }) {
  const [guide,show] = React.useState(false);
  function switchTo(role) {
    if (location.hash) history.replaceState(null,"",location.pathname+location.search);
    if (role==="login") logout();
    else setSession(role==="STUDENT"?customerSession():{token:role,user:{role}});
    window.scrollTo({top:0,behavior:"instant"});
  }
  return (
    <section className="preview-tools" aria-label="Project demo">
      <nav aria-label="Preview controls">
        <strong>DEMO <span>v1.00</span></strong>
        {Object.entries({STUDENT:"Customer",STAFF:"Kitchen",ADMIN:"Admin"}).map(([role,label])=>
          <button key={role} aria-pressed={session?.user.role===role ||
            (role==="STUDENT" && session && !["ADMIN","STAFF"].includes(session.user.role)) || false}
            onClick={()=>switchTo(role)}>{label}</button>)}
        <button aria-expanded={guide} aria-controls="demo-guide" onClick={()=>show(!guide)}>
          {guide?"Close":"Guide"}
        </button>
      </nav>
      {guide && <div id="demo-guide">
        <b>Smart Canteen · MET Nashik</b>
        <p>Use sample details. Orders stay in this browser and payments are simulated.</p>
        <ol>
          <li><b>Customer</b> · Add a dish, review the cart, place the order and select Simulate Razorpay. Note the order number and close the order.</li>
          <li><b>Kitchen</b> · Find the number, accept the order, start preparing and mark it ready.</li>
          <li><b>Customer</b> · Open My orders to show the pickup QR. Copy the code for a counter check in Kitchen.</li>
          <li><b>Admin</b> · Edit prep time or availability and review sales and feedback.</li>
          <li><b>Reviews</b> · Load reported review adds sample pickups and 3 simulated reports. Under Admin, open Reported dish reviews. Restore or set a fee, then check the Customer cart.</li>
        </ol>
        <div className="demo-actions">
        <button onClick={()=>{show(false);switchTo("login")}}>Login screen</button>
        <button onClick={()=>{sampleRewards();location.reload()}}>Load reward demo</button>
        <button onClick={()=>{
          const owner=customerSession().token;
          sampleRewards(owner);
          if(!sampleCase(owner))return alert("Sample cases already used. Check Reported dish reviews.");
          show(false);switchTo("ADMIN");
        }}>Load reported review</button>
        <button
          onClick={() => {
            if (!window.confirm("Remove all demo accounts, orders and menu edits from this browser?")) return;
            resetPreview();
            sessionStorage.removeItem("canteen-resume-1");
            localStorage.removeItem("canteen-preview-v1");
            localStorage.removeItem("sc-feedback");
            localStorage.removeItem("demo-counter");
            localStorage.removeItem("demo-dish-reviews");
            localStorage.removeItem("demo-service");
            localStorage.removeItem("demo-dish-settings");
            for (const key of Object.keys(localStorage))
              if (
                key.startsWith("canteen-favourites-") ||
                key.startsWith("demo-cart-") ||
                key.startsWith("canteen-read-") ||
                key.startsWith("demo-orders-")
              )
                localStorage.removeItem(key);
            location.reload();
          }}
        >
          Reset demo
        </button>
      </div></div>}
    </section>
  );
}
