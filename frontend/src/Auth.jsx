import {loadDraft,saveDraft} from "./session";
import React,{useState} from "react";
import {ArrowLeft,ArrowRight,Eye,EyeOff,Mail,LockKeyhole,ChevronRight,CheckCircle2} from "lucide-react";
import {Photo} from "./Storefront";
import {names,portrait} from "./Mobile";
import {request} from "./api";
import "./auth.css";

const demo=import.meta.env.MODE==="demo";
const dishes=["Nashik Misal Pav","Kanda Poha","Idli Sambar","Maharashtrian Thali"];
const titles={login:"Welcome back",signup:"Create account",recover:"Reset password",created:"Account created",reset:"Password updated"};
export default function Auth({onLogin,notice}){
 const [draft]=useState(loadDraft)
 const [name,setName]=useState(draft.name||""),[mobile,setMobile]=useState(draft.mobile||""),[role,setRole]=useState(draft.role||"STUDENT")
 const [page,setPage]=useState(draft.page||"login"),[email,setEmail]=useState(draft.email||""),[error,setError]=useState(notice),
 [show,toggle]=useState(false),[busy,wait]=useState(false),[face,choose]=useState(draft.face??3),
 [code,setCode]=useState(""),[dish,change]=useState(0)
 const signup=page==="signup",login=page==="login",recover=page==="recover",done=page==="created"||page==="reset"
 React.useLayoutEffect(()=>{
  saveDraft(done ? {page:"login",email} : {page,email,name,mobile,role,face})
 },[page,email,name,mobile,role,face,done])
 function go(next){setPage(next);toggle(false);setError("");if(next==="login")setCode("")}
 async function submit(e){
  e.preventDefault()
  if(done){go("login");return}
  const data=Object.fromEntries(new FormData(e.currentTarget))
  data.email=email.trim().toLowerCase()
  if(signup){
   data.name=data.name.trim()
   if(!demo)data.avatar=face
   if(!data.name)return setError("Enter your full name.")
  }
  if(new TextEncoder().encode(data.password).length>72)return setError("Password must fit within 72 UTF-8 bytes.")
  wait(true);setError("")
  try{
   const result=await request(login?"login":signup?"register":demo?"recover":"recovery",null,"POST",data)
   if(login)return onLogin(result)
   if(signup){
    try{
     localStorage.setItem("sc-face-canteen-name-"+data.email,JSON.stringify(face))
     localStorage.removeItem("canteen-name-"+data.email)
    }catch{}
   }
   setName("");setMobile("");setRole("STUDENT");choose(3);setCode(demo?result:result.code);go(signup?"created":"reset")
  }catch(err){setError(recover && err.status===400 ? "Check the email, recovery code and new password." : err.message)}finally{wait(false)}
 }
 return <main className="auth entry">
  <section className="poster">
   <small>MET NASHIK &nbsp; / &nbsp; CAMPUS MENU</small>
   <h1>What’s<br/>cooking<span>?</span></h1>
   <p>Find your favourite before the bell rings.</p>
   <Photo key={dish} name={dishes[dish]} hero/>
   <button className="taste" aria-label="Show next dish" onClick={()=>change((dish+1)%dishes.length)}><span aria-live="polite">{dishes[dish]}</span><ChevronRight size={17}/></button>
  </section>
  <form key={page} onSubmit={submit} inert={busy}>
   {!login&&!done&&<button className="link back" type="button" onClick={()=>go("login")}><ArrowLeft size={16}/> Back to sign in</button>}
   {done&&<CheckCircle2 size={36} color="var(--green)"/>}
   <h2>{titles[page]}</h2>
   {done?<div className="recovery" role="status">
    <p>Save this one-time recovery code before signing in. You’ll need it if you forget your password.</p>
    <output>{code}</output>
   </div>:<>
    <p>{login?"Sign in to see today’s menu.":signup?"Choose how you use the canteen.":"Enter the recovery code shown when you created your account or last reset your password."}</p>
    {signup&&<>
     <fieldset><legend>Choose avatar</legend><div className="portraits">{names.map((name,i)=><button key={name} type="button" title={name} aria-label={name} aria-pressed={face===i} style={portrait(i)} onClick={()=>choose(i)}/>)}</div></fieldset>
     <label>Full name<input name="name" value={name} onChange={e=>setName(e.target.value)} required autoComplete="name" maxLength={60} placeholder="Your full name"/></label>
     <label>Mobile number<span className="entry-field"><span>+91</span><input required type="tel" inputMode="numeric" autoComplete="tel-national" pattern="[6-9][0-9]{9}" title="10 digits starting with 6, 7, 8 or 9" name="mobile" value={mobile} onChange={e=>setMobile(e.target.value)} placeholder="10-digit mobile number"/></span></label>
     <label>Account type<select name="role" value={role} onChange={e=>setRole(e.target.value)}><option value="STUDENT">Student</option><option value="TEACHER">Teacher</option><option value="CUSTOMER">General customer</option></select></label>
    </>}
    <label>Email<span className="entry-field"><Mail size={18}/><input required type="email" autoComplete="username" name="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254} placeholder="you@example.com"/></span></label>
    {recover&&<label>Recovery code<input required name="code" autoComplete="off" placeholder="Your one-time recovery code"/></label>}
    <div className="password-row"><label htmlFor="entry-password">{recover?"New password":"Password"}</label>
     {login&&<button className="link" type="button" onClick={()=>go("recover")}>Forgot password?</button>}
    </div>
    <div className="entry-field"><LockKeyhole size={18}/><input id="entry-password" required name="password" type={show?"text":"password"} minLength={login?1:10} maxLength={72} autoComplete={login?"current-password":"new-password"} placeholder={login?"Enter your password":"At least 10 characters"}/>
     <button aria-label={show?"Hide password":"Show password"} type="button" onClick={()=>toggle(!show)}>{show?<EyeOff size={19}/>:<Eye size={19}/>}</button>
    </div>
   </>}
   {error&&<p role="alert">{error}</p>}
   <button className="primary w-full" disabled={busy}>{busy?"Please wait…":done?"Back to sign in":login?"Sign in":titles[page]}<ArrowRight size={18}/></button>
   {login&&<div className="join">New here? <button type="button" className="link" aria-label="New here? Create account" onClick={()=>go("signup")}>Create account</button></div>}
   {demo&&<small className="demo-hint">Demo only · Use dummy details. Saved in this browser. Sign out when finished.</small>}
  </form>
 </main>
}
