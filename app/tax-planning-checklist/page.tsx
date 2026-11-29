"use client";
import Link from "next/link";
const groups = [
["Income and tax returns", ["Most recent federal and state tax returns (two years if available)", "Recent pay statements, W-2s and 1099s", "Estimated tax payments and expected income changes"]],
["Investments and retirement", ["Recent investment and retirement account statements", "Cost basis and unrealized gains, if available", "Expected retirement dates, pensions, Social Security and distributions"]],
["Business and real estate, if applicable", ["Year-to-date profit and loss statement and balance sheet", "Business entity structure, ownership and payroll details", "Rental property income, expenses and depreciation schedules", "Expected business or property sales"]],
["Family and other planning", ["Expected major purchases, gifts or charitable contributions", "Existing estate planning documents and beneficiary information", "Questions, priorities and upcoming financial decisions"]]
] as const;
export default function Checklist() {
return <main className="min-h-screen bg-[#f8f5ef] px-5 py-12 text-[#10243b] print:bg-white print:py-0"><div className="mx-auto max-w-3xl">
<p className="text-sm font-bold uppercase tracking-widest text-[#80602c]">Unity Tax Planning</p>
<h1 className="mt-3 font-serif text-4xl md:text-5xl">Tax Planning Preparation Checklist</h1>
<p className="mt-4 leading-7">Gather the items that apply to your situation before your Tax Opportunity Review. You do not need every document to schedule a conversation.</p>
<div className="mt-6 flex flex-wrap gap-4 print:hidden"><button type="button" onClick={()=>window.print()} className="rounded-xl bg-[#10243b] px-5 py-3 font-semibold text-white">Print / Save as PDF</button><Link href="/thank-you" className="rounded-xl border border-[#10243b] px-5 py-3 font-semibold">Back to assessment confirmation</Link></div>
{groups.map(([title,items])=><section key={title} className="mt-6 break-inside-avoid rounded-xl border border-[#d6bc87] bg-white p-5"><h2 className="font-serif text-2xl">{title}</h2><div className="mt-3 space-y-3">{items.map(item=><label key={item} className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-[#10243b]"/><span>{item}</span></label>)}</div></section>)}
<p className="mt-6 text-sm leading-6">For your privacy, do not send sensitive documents by ordinary email. Ask your advisor for secure upload instructions. This checklist is for preparation only and is not tax advice.</p>
</div></main>;
}
