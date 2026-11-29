"use client";
import {useState,useEffect} from "react";
import {supabase} from "@/lib/supabase";
export default function AccountSecurity({onVerified}:{onVerified:()=>void}){
 const [factor,setFactor]=useState("");
 const [qr,setQr]=useState("");
 const [code,setCode]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(true);
 useEffect(()=>{supabase.auth.mfa.listFactors().then(({data,error})=>{if(error)setMessage("Unable to load authentication factors.");else setFactor(data.totp.find(f=>f.status==="verified")?.id||"");setBusy(false);});},[]);
 async function enroll(){setBusy(true);setMessage("");try{const {data,error}=await supabase.auth.mfa.enroll({factorType:"totp",friendlyName:"Unity Mission Control"});if(error||!data)throw Error();setFactor(data.id);setQr(data.totp.qr_code);}catch{setMessage("Enrollment failed. Contact your administrator.");}finally{setBusy(false);}}
 async function verify(){setBusy(true);setMessage("");try{const {error}=await supabase.auth.mfa.challengeAndVerify({factorId:factor,code});if(error)throw Error();setQr("");setCode("");onVerified();}catch{setMessage("Verification failed. Try a fresh code.");}finally{setBusy(false);}}
 return <main className="min-h-screen bg-[#10243b] text-white flex items-center justify-center p-6"><section className="w-full max-w-md border border-[#d6bc87]/40 rounded-xl p-8 space-y-5"><h1 className="font-serif text-3xl">Account security</h1><p>Verify your identity with Microsoft Authenticator.</p>{!factor&&<button disabled={busy} onClick={enroll} className="bg-[#d6bc87] text-[#10243b] rounded p-3">Set up authenticator</button>}{qr&&<><p>In Microsoft Authenticator, add an Other account and scan this code. Do not share it.</p><img src={qr} alt="Private authenticator enrollment QR code" className="bg-white p-3 w-56"/></>}{factor&&<form onSubmit={e=>{e.preventDefault();void verify();}} className="space-y-4"><label className="block">Six-digit code<input autoComplete="one-time-code" inputMode="numeric" value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,"").slice(0,6))} className="block w-full bg-white text-[#10243b] p-3 rounded"/></label><button className="bg-[#d6bc87] text-[#10243b] p-3 rounded" disabled={busy||code.length!==6}>Verify</button></form>}<p role="status">{message}</p><button onClick={async()=>{await supabase.auth.signOut({scope:"local"});window.location.assign("/mission-control/login");}}>Sign out</button></section></main>;
}
