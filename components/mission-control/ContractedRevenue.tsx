"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {supabase} from "@/lib/supabase";
type Summary={mrr:number;active:number;memberships:number};
export default function ContractedRevenue(){
 const [summary,setSummary]=useState<Summary|null>(null),[failed,setFailed]=useState(false),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let cancelled=false;setSummary(null);setFailed(false);
 async function load(){try{
 const {data:auth,error:authError}=await supabase.auth.getUser();
 if(authError||auth.user?.id!=="0781a63f-69ff-435b-9b82-3df205cd4662")throw Error("Unauthorized");
 const today=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 let cents=0,active=0,memberships=0;
 for(let offset=0;;offset+=200){
 const {data,error}=await supabase.from("client_engagements").select("id,monthly_fee,plan,ends_on").eq("status","Active").lte("starts_on",today).order("id").range(offset,offset+199);
 if(error||!data)throw Error("Ledger unavailable");
 for(const row of data){if(row.ends_on&&row.ends_on<today)continue;active++;if(row.plan!=="Standalone"){memberships++;cents+=Math.round(Number(row.monthly_fee)*100);}}
 if(data.length<200)break;
 }
 if(!cancelled)setSummary({mrr:cents/100,active,memberships});
 }catch{if(!cancelled)setFailed(true);}}
 void load();return()=>{cancelled=true};},[refresh]);
 const money=(n:number)=>n.toLocaleString("en-US",{style:"currency",currency:"USD"});
 return <section className="my-6 rounded-xl border border-white/10 bg-[#162d46] p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold text-white">Contracted revenue</h2><div className="flex gap-4"><button type="button" onClick={()=>setRefresh(x=>x+1)} className="text-slate-300">Refresh</button><Link href="/mission-control/revenue/engagements" className="text-[#d6bc87]">Manage engagements →</Link></div></div><p className="mt-2 text-sm text-slate-300">Signed active engagements only. Not cash collected or pipeline forecasts.</p>{failed&&<p role="alert" className="mt-3 text-[#d6bc87]">Revenue unavailable. Check administrator access and try refreshing.</p>}<div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[["Contracted MRR",summary?money(summary.mrr):"—"],["Annualized run rate",summary?money(summary.mrr*12):"—"],["Active memberships",summary?String(summary.memberships):"—"],["Active engagements",summary?String(summary.active):"—"]].map(([label,value])=><div key={label} className="rounded-lg border border-white/10 bg-[#1b334d] p-4"><p className="text-sm text-slate-300">{label}</p><p className="mt-2 text-2xl font-semibold text-white">{value}</p></div>)}</div></section>;
}
