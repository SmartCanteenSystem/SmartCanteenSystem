const key="demo-dish-reviews";
const read=()=>JSON.parse(localStorage.getItem(key)||"[]");
const ticket=(owner,id)=>JSON.parse(localStorage.getItem("demo-orders-"+owner)||"[]").find(t=>t.summary.id===id);
const fail=(status=409)=>{throw Object.assign(Error(),{status})};
export const reviewed=(order,line)=>read().some(r=>r.order===order&&r.line===line);
export function due(token,saved){
  for(const r of read().filter(r=>r.owner===token&&r.amount).sort((a,b)=>a.at-b.at)){
    const used=saved.filter(t=>t.penaltyLine===r.id);
    if(used.some(t=>["VERIFIED","REFUNDED"].includes(t.summary.paymentStatus)))continue;
    return {line:r.id,amount:r.amount,pendingOrder:used.find(t=>t.summary.status!=="CANCELLED")?.summary.id??null};
  }
  return null;
}
export function reviews(path,token,method,body){
  const [scope,id,action,line]=path.split("/");
  const all=read();
  if(scope==="admin"){
    if(token!=="ADMIN")fail(403);
    const pending=all.filter(r=>r.state==="PENDING");
    if(method==="GET")return pending.map(r=>{
      const count=x=>r.reports.filter(p=>p.reason===x).length;
      return {id:r.id,dish:r.name,message:r.message,abuse:count("ABUSE"),spam:count("SPAM"),privacy:count("PRIVACY")};
    });
    const r=pending.find(x=>x.id===action);
    if(!r||method!=="POST")fail();
    const {remove,amount}=body;
    if(typeof remove!=="boolean"||(remove?(!Number.isInteger(amount)||amount<1||amount>500):amount!=null))fail(400);
    Object.assign(r,{amount,state:remove?"REMOVED":"RESTORED",at:Date.now()});
  }else{
    if(!token||["STAFF","ADMIN"].includes(token))fail(403);
    if(id==="dishes"&&method==="GET")return all.filter(r=>String(r.dish)===action&&["PUBLIC","RESTORED"].includes(r.state)).slice(0,30)
      .map(r=>({id:r.id,message:r.message,createdAt:r.createdAt,stars:ticket(r.owner,r.order)?.lines[r.line-1]?.stars,
        mine:r.owner===token,reported:r.reports.some(p=>p.token===token),restored:r.state==="RESTORED"}));
    if(method!=="POST")fail(400);
    if(id==="reviews"&&line==="report"){
      const r=all.find(x=>x.id===action);
      if(!r||r.owner===token||r.state!=="PUBLIC"||r.reports.some(p=>p.token===token))fail();
      if(!["ABUSE","PRIVACY","SPAM"].includes(body?.reason))fail(400);
      r.reports.push({token,reason:body.reason});
      if(r.reports.length>=3)r.state="PENDING";
    }else{
      const t=ticket(token,id),item=t?.lines[Number(line)-1];
      if(!item?.itemId||t.summary.status!=="COLLECTED"||t.summary.paymentStatus!=="VERIFIED"||reviewed(id,Number(line)))fail();
      if(typeof body?.message!=="string"||!body.message.trim()||body.message.length>400)fail(400);
      all.unshift({id:crypto.randomUUID(),order:id,line:Number(line),owner:token,message:body.message.trim(),
        dish:item.itemId,name:item.name,createdAt:new Date().toISOString(),state:"PUBLIC",reports:[]});
    }
  }
  localStorage.setItem(key,JSON.stringify(all));
}

// Only simulated pickups are eligible for this demo fixture.
export function sampleCase(owner){
  const rows=JSON.parse(localStorage.getItem("demo-orders-"+owner)||"[]");
  const order=rows.find(t=>t.rewardDemo&&!reviewed(t.summary.id,1));
  if(!order)return false;
  reviews("orders/"+order.summary.id+"/reviews/1",owner,"POST",{message:"Sample spam · Click here for free gift cards!"});
  const id=read()[0].id;
  for(const who of ["sample1","sample2","sample3"])
    reviews("orders/reviews/"+id+"/report",who,"POST",{reason:"SPAM"});
  return true;
}
