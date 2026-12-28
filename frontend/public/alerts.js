const messages={
  READY:"Your order is ready. Show your pickup QR at the counter.",
  DUE:"Your refund has been initiated.",
  SUBMITTED:"Your refund has been submitted.",
  PENDING:"Your refund is being processed.",
  FAILED:"Your refund needs attention. Contact the counter.",
  PROCESSED:"Your refund has been processed."
};
self.addEventListener("push",event=>{
  const [state,id]=(event.data?.text()||"").split(" ");
  const valid=Object.hasOwn(messages,state)&&/^[0-9a-f]{8}$/.test(id);
  event.waitUntil(self.registration.showNotification(valid?"Smart Canteen · #"+id:"Smart Canteen",{
    body:valid?messages[state]:"Check My orders for an update.",
    icon:"/canteen.svg",tag:valid?"canteen-"+id:"canteen"
  }));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
    const win=windows.find(w=>new URL(w.url).origin===self.location.origin);
    if(!win)return self.clients.openWindow("/?alerts=1");
    await win.focus();
    win.postMessage("canteen-alert");
  })());
});
