const clock=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Kolkata",hourCycle:"h23",hour:"2-digit"});
export function greeting(name,date=new Date()){
 const hour=Number(clock.format(date));
 const period=hour<5?"Evening":hour<12?"Morning":hour<17?"Afternoon":"Evening";
 const first=name?.trim().split(/\s+/)[0];
 return "Good "+period+(first?", "+first+" Ji!":"!");
}
