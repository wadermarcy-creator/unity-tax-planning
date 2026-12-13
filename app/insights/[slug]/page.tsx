import type { Metadata } from "next";
import { defaultSharingImage } from "@/lib/metadata";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import DisclosureFooter from "@/components/DisclosureFooter";
import { articles } from "../articles";
import { cornerstone } from "../cornerstone";
type Props = { params: Promise<{slug:string}> };
export function generateStaticParams(){return articles.map(([slug])=>({slug}));}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const article = articles.find(([articleSlug]) => articleSlug === slug);
  if (!article) return {};

  const [, , title, description] = article;
  return {
    title,
    description,
    alternates: { canonical: `/insights/${slug}` },
    openGraph: {
      type: "article",
      title,
      description,
      images: [defaultSharingImage],
    },
  };
}

export default async function Guide({params}:Props){
const {slug}=await params;const a=articles.find(x=>x[0]===slug);const g=cornerstone[slug];if(!a||!g)notFound();
const minutes=Math.ceil(g.sections.flat().join(" ").split(/\s+/).length/200);
const schema={"@context":"https://schema.org","@type":"Article",headline:a[2],description:a[3],author:{"@type":"Organization",name:"Unity Tax Planning",url:"https://www.unitytaxplanning.com/about"},publisher:{"@type":"Organization",name:"Unity Tax Planning"},mainEntityOfPage:"https://www.unitytaxplanning.com/insights/"+slug};
return <main className="min-h-screen bg-[#f8f5ef] text-[#10243b]"><Navbar/><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replace(/</g,"\\u003c")}}/><article className="mx-auto max-w-4xl px-6 py-14"><Link href="/insights" className="underline">All tax planning insights</Link><p className="mt-8 text-sm uppercase tracking-widest text-[#80602b]">{a[1]}</p><h1 className="mt-4 font-serif text-4xl sm:text-5xl">{a[2]}</h1><p className="mt-5 text-xl leading-8">{a[3]}</p><p className="mt-4 text-sm">Unity Tax Planning editorial team · {minutes} min read (main guide)</p><nav aria-label="Table of contents" className="mt-8 border border-[#ded7ca] bg-white p-6"><h2 className="font-serif text-2xl">In this guide</h2><ol className="mt-4 list-decimal space-y-2 pl-5">{g.sections.map(([heading],i)=><li key={heading}><a className="underline underline-offset-4" href={"#section-"+i}>{heading}</a></li>)}<li><a href="#comparison" className="underline">Compare your options</a></li><li><a href="#faq" className="underline">Frequently asked questions</a></li></ol></nav><div className="mt-10 space-y-10">{g.sections.map(([heading,...paragraphs],i)=><section key={heading} id={"section-"+i} className="scroll-mt-8"><h2 className="font-serif text-3xl">{heading}</h2>{paragraphs.map((p,j)=><p key={j} className="mt-4 text-lg leading-8">{p}</p>)}{i===2&&<aside className="mt-6 border-l-4 border-[#d6bc87] bg-white p-5"><p className="font-semibold">Not sure which strategies apply to your situation?</p><Link href="/tax-opportunity-scan" className="mt-2 inline-block underline">Explore your opportunities with a free assessment.</Link></aside>}</section>)}</div><section id="comparison" className="mt-10 scroll-mt-8"><h2 className="font-serif text-3xl">Compare your options</h2><div className="mt-5 overflow-x-auto"><table className="w-full border-collapse text-left text-sm"><thead className="bg-[#10243b] text-white"><tr>{g.table[0].map(c=><th scope="col" key={c} className="p-3">{c}</th>)}</tr></thead><tbody>{g.table.slice(1).map(row=><tr key={row[0]} className="border-b border-[#ded7ca] bg-white">{row.map((c,i)=><td key={i} className="p-3 align-top">{c}</td>)}</tr>)}</tbody></table></div></section><section id="faq" className="mt-10 scroll-mt-8"><h2 className="font-serif text-3xl">Frequently asked questions</h2>{g.faq.map(([q,answer])=><div key={q} className="mt-5 border-b border-[#ded7ca] pb-5"><h3 className="font-semibold text-lg">{q}</h3><p className="mt-2 leading-7">{answer}</p></div>)}</section><h2 className="mt-10 font-serif text-2xl">Further reading and official resources</h2><ul className="mt-4 space-y-3"><li><a className="underline" href={a[5]}>IRS overview</a></li>{g.sources.map(([label,url])=><li key={url}><a className="underline" href={url}>{label}</a></li>)}</ul><p className="mt-6 text-sm leading-6">Educational information only, not individualized tax, legal or investment advice. Examples are hypothetical and use simplified assumptions, not actual tax projections. Eligibility and tax treatment depend on your circumstances and applicable law.</p><section className="mt-10 flex flex-col gap-5 border border-[#ded7ca] bg-white p-6 sm:flex-row"><Image src="/wade-marcy-crpc.jpg" alt="Wade Marcy, CRPC®" width={120} height={120} className="h-28 w-28 rounded-lg object-cover"/><div><p className="text-xs uppercase tracking-widest text-[#80602b]">Meet our founder</p><h2 className="mt-2 font-serif text-2xl">Wade Marcy, CRPC®</h2><p className="mt-2 leading-7">Financial planner with over eight years of financial services experience, focused on coordinated financial and tax planning for business owners, professionals and retirees.</p><Link href="/about" className="mt-3 inline-block underline">Learn more about Wade and Unity</Link></div></section><section className="mt-10 rounded-lg bg-[#10243b] p-7 text-white"><h2 className="font-serif text-3xl">What opportunities might apply to you?</h2><Link href="/tax-opportunity-scan" className="mt-5 inline-block rounded bg-[#d6bc87] px-5 py-3 font-semibold text-[#10243b]">Start your free Tax Opportunity Scan</Link><Link href="/pricing" className="mt-4 block underline">Explore planning memberships</Link></section><h2 className="mt-10 font-serif text-2xl">Related tax planning guides</h2><ul className="mt-4 space-y-3">{articles.filter(x=>x[0]!==slug).map(x=><li key={x[0]}><Link className="underline" href={"/insights/"+x[0]}>{x[2]}</Link></li>)}</ul></article><DisclosureFooter/></main>;}
