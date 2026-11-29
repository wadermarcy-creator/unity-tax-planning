// Illustrative forecasts only; never booked or collected revenue.
export function incomeFloor(value: unknown): number {
 const m=String(value??"").match(/([0-9,.]+)\s*([kKmM])?/);
 return m ? (Number(m[1].replace(/,/g,""))||0)*(m[2]?.toLowerCase()==="m"?1000000:m[2]?.toLowerCase()==="k"?1000:1):0;
}
export function forecastFee(score:number,income:number):number {
 return score>=130&&income>=500000?11988:score>=100?7488:2888;
}
export function stageWeight(stage:string):number {
 return ({"New Assessment":0.15,"Qualified":0.30,"Contacted":0.25,"Meeting Scheduled":0.45,"Discovery":0.50,"Proposal Sent":0.65} as Record<string,number>)[stage]??0;
}
export function forecastStage(lead:Record<string,unknown>):string {
 const s=String(lead.status||lead.pipeline_stage||lead.stage||lead.lead_status||"").trim().toLowerCase();
 if(/archived|completed/.test(s))return "Completed / Archived";
 if(/closed|lost/.test(s))return "Closed";
 if(/won|client/.test(s))return "Won";
 if(s.includes("hazel"))return "Sent to Hazel";
 if(s.includes("proposal"))return "Proposal Sent";
 if(/scheduled|meeting/.test(s))return "Meeting Scheduled";
 if(s==="discovery")return "Discovery";
 if(s==="contacted")return "Contacted";
 if(/qualified|reviewing/.test(s))return "Qualified";
 return "New Assessment";
}
