"use client";
import {useEffect,useState} from "react";
import {supabase} from "@/lib/supabase";
import Header from "@/components/mission-control/Header";
type Entry={id:string;client_name:string;plan:string;monthly_fee:number;initial_fee:number;signed_on:string;starts_on:string;ends_on:string|null;status:string;payment_status:string};
const blank={client_name:"",plan:"Essential",monthly_fee:199,initial_fee:500,signed_on:"",starts_on:"",ends_on:"",status:"Active",payment_status:"Not recorded"};
const money=(n:number)=>n.toLocaleString("en-US",{style:"currency",currency:"USD"});
export default function Engagements(){
 const [rows,setRows]=useState<Entry[]>([]),[form,setForm]=useState(blank),[edit,setEdit]=useState<string|null>(null),[message,setMessage]=useState(""),[ready,setReady]=useState(false),[busy,setBusy]=useState(false);
 function load() {
   return supabase.from("client_engagements").select("*").order("created_at",{ascending:false}).then(({data,error}) => {
     if(error){setReady(false);setMessage("Engagement ledger unavailable. Database setup or administrator access is required.");return false;}
     setRows(data as Entry[]);setReady(true);return true;
   });
 }
 useEffect(()=>{void load()},[]);
 const today=new Date().toLocaleDateString("en-CA",{timeZone:"America/New_York"});
 const active=rows.filter(r=>r.status==="Active"&&r.starts_on<=today&&(!r.ends_on||r.ends_on>=today));
 const mrr=active.reduce((n,r)=>n+Number(r.monthly_fee),0);
 async function save(e:React.FormEvent){e.preventDefault();if(busy||!ready)return;setBusy(true);setMessage("");try{const payload={...form,client_name:form.client_name.trim(),ends_on:form.ends_on||null};if(!payload.client_name||!Number.isFinite(form.monthly_fee)||!Number.isFinite(form.initial_fee)||form.monthly_fee<0||form.initial_fee<0)throw Error("Invalid entry");
 const query=edit?supabase.from("client_engagements").update(payload).eq("id",edit):supabase.from("client_engagements").insert(payload);
 const {error,data}=await query.select("id").single();if(error||!data)throw Error("Save failed");setEdit(null);setForm(blank);if(await load())setMessage("Engagement saved.");}catch{setMessage("Unable to save. Check dates, fees and administrator access.");}finally{setBusy(false);}}
 const field="w-full rounded-lg border border-white/20 bg-[#1b334d] p-3 text-white";
 return <div><Header title="Client revenue tracking" subtitle="Signed engagements only — manual ledger, not payment processing."/><main className="space-y-5 p-6"><a href="/mission-control/revenue" className="text-[#d6bc87]">Back to Revenue Intelligence</a>
 <div className="grid gap-4 md:grid-cols-3">{[["Contracted MRR",ready?money(mrr):"—"],["Annualized run rate",ready?money(mrr*12):"—"],["Active engagements",ready?String(active.length):"—"]].map(([label,value])=><div key={label} className="rounded-xl bg-[#162d46] p-5"><p className="text-slate-300">{label}</p><p className="text-2xl text-white">{value}</p></div>)}</div>
 <p className="text-sm text-slate-300">Contracted fees are not cash collected. Payment status is manually maintained. Record only signed agreements.</p><p role="status" className="text-[#d6bc87]">{message}</p>
 <form onSubmit={save} className="grid gap-4 rounded-xl bg-[#162d46] p-5 md:grid-cols-2"><h2 className="text-xl text-white md:col-span-2">{edit?"Edit engagement":"New signed engagement"}</h2>
 <label>Client name<input className={field} required maxLength={200} value={form.client_name} onChange={e=>setForm({...form,client_name:e.target.value})}/></label>
 <label>Plan<select className={field} value={form.plan} onChange={e=>{const plan=e.target.value;const fees:Record<string,number[]>={Essential:[199,500],Advanced:[499,1500],"Private Advisory":[999,0],Standalone:[0,995]};setForm({...form,plan,monthly_fee:fees[plan][0],initial_fee:fees[plan][1]})}}>{["Essential","Advanced","Private Advisory","Standalone"].map(x=><option key={x}>{x}</option>)}</select></label>
 {(["monthly_fee","initial_fee"] as const).map(k=><label key={k}>{k==="monthly_fee"?"Agreed monthly fee":"Agreed upfront / standalone fee"}<input className={field} type="number" min="0" step=".01" required value={form[k]} onChange={e=>setForm({...form,[k]:Number(e.target.value)})}/></label>)}
 {(["signed_on","starts_on","ends_on"] as const).map(k=><label key={k}>{k.replace("_"," ")}<input className={field} type="date" required={k!=="ends_on"} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}
 <label>Engagement status<select className={field} value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>{["Active","Paused","Ended"].map(x=><option key={x}>{x}</option>)}</select></label><label>Payment status<select className={field} value={form.payment_status} onChange={e=>setForm({...form,payment_status:e.target.value})}>{["Not recorded","Current","Overdue"].map(x=><option key={x}>{x}</option>)}</select></label>
 <div className="flex gap-2"><button disabled={!ready||busy} className="rounded-lg bg-[#d6bc87] px-4 py-3 text-[#10243b] disabled:opacity-50">Save engagement</button>{edit&&<button type="button" onClick={()=>{setEdit(null);setForm(blank)}}>Cancel</button>}</div></form>
 <section className="space-y-3"><h2 className="text-xl text-white">Engagement register</h2>{ready&&rows.length===0&&<p>No signed engagements recorded.</p>}{rows.map(r=><div key={r.id} id={`engagement-${r.id}`} className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#162d46] p-4"><div><p className="font-semibold text-white">{r.client_name} · {r.plan}</p><p className="text-sm text-slate-300">{money(Number(r.monthly_fee))}/mo · {money(Number(r.initial_fee))} initial · {r.status} · {r.payment_status}</p><p className="mt-1 text-xs text-slate-300">Engagement reference <code>{r.id}</code></p></div><button type="button" className="text-[#d6bc87]" onClick={()=>{setEdit(r.id);setForm({client_name:r.client_name,plan:r.plan,monthly_fee:Number(r.monthly_fee),initial_fee:Number(r.initial_fee),signed_on:r.signed_on,starts_on:r.starts_on,ends_on:r.ends_on||"",status:r.status,payment_status:r.payment_status})}}>Edit</button></div>)}</section></main></div>
}
