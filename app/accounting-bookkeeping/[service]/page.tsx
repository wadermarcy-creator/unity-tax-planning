import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Navbar from "@/components/Navbar";
import DisclosureFooter from "@/components/DisclosureFooter";
import { accountingServices } from "@/lib/accounting-services";
import { defaultSharingImage } from "@/lib/metadata";

type Props = { params: Promise<{ service: string }> };

function getService(slug: string) {
  const service = accountingServices.find((item) => item.slug === slug);
  if (!service) notFound();
  return service;
}

export function generateStaticParams() {
  return accountingServices.map(({ slug }) => ({ service: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, description, slug } = getService((await params).service);
  const url = `/accounting-bookkeeping/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, images: [defaultSharingImage] },
  };
}

export default async function AccountingServicePage({ params }: Props) {
  const service = getService((await params).service);
  return (
    <main className="min-h-screen bg-[#f8f5ef] text-[#10243b]">
      <Navbar />
      <article className="mx-auto max-w-4xl px-6 py-16 sm:py-20">
        <Link
          href="/accounting-bookkeeping"
          className="text-sm font-semibold text-[#725a2c] underline underline-offset-4"
        >
          Accounting &amp; bookkeeping
        </Link>
        <h1 className="mt-6 font-serif text-5xl leading-tight sm:text-6xl">
          {service.title}
        </h1>
        <p className="mt-6 text-xl leading-8 text-slate-700">
          {service.introduction}
        </p>
        <div className="mt-10 divide-y divide-[#ded7ca] border-y border-[#ded7ca]">
          {service.sections.map((section) => (
            <section key={section.title} className="py-7">
              <h2 className="font-serif text-3xl">{section.title}</h2>
              <p className="mt-3 leading-7 text-slate-700">{section.body}</p>
            </section>
          ))}
        </div>
        <Link
          href="/pricing#business-memberships"
          className="mt-8 inline-block rounded-md bg-[#10243b] px-5 py-3 font-semibold text-white"
        >
          View proposed business pricing
        </Link>
      </article>
      <DisclosureFooter />
    </main>
  );
}
