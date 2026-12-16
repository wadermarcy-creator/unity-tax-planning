import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import DisclosureFooter from "@/components/DisclosureFooter";
import { accountingServices } from "@/lib/accounting-services";
import { defaultSharingImage } from "@/lib/metadata";

const title = "Accounting & Bookkeeping for Business Owners";
const description =
  "Explore monthly bookkeeping, reconciliation, financial statements and integrated tax advisory memberships for business owners.";
const url = "/accounting-bookkeeping";
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { title, description, url, images: [defaultSharingImage] },
};

export default function AccountingPage() {
  return (
    <main className="min-h-screen bg-[#f8f5ef] text-[#10243b]">
      <Navbar />
      <section className="bg-[#10243b] px-6 py-20 text-white sm:py-24">
        <div className="mx-auto max-w-7xl">
          <p className="text-sm font-semibold tracking-wide text-[#d6bc87]">
            Business services
          </p>
          <h1 className="mt-4 font-serif text-5xl sm:text-6xl">
            Accounting &amp; bookkeeping
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-slate-200">
            Know where your business stands each month. Our proposed business
            memberships bring bookkeeping, financial statements, tax preparation
            and proactive planning into one engagement.
          </p>
          <Link
            href="/pricing#business-memberships"
            className="mt-8 inline-block rounded-md bg-[#d6bc87] px-5 py-3 font-semibold text-[#10243b]"
          >
            Compare business memberships
          </Link>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-6 py-16">
        <h2 className="font-serif text-4xl">How the services fit together</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {accountingServices.map((service) => (
            <article
              key={service.slug}
              className="border border-[#ded7ca] bg-white p-7 sm:p-9"
            >
              <h3 className="font-serif text-3xl">
                <Link
                  href={`${url}/${service.slug}`}
                  className="underline decoration-[#c9b486] underline-offset-4"
                >
                  {service.title}
                </Link>
              </h3>
              <p className="mt-4 leading-7 text-slate-700">
                {service.introduction}
              </p>
            </article>
          ))}
        </div>
      </section>
      <section className="border-t border-[#ded7ca] bg-white px-6 py-14">
        <div className="mx-auto max-w-7xl">
          <h2 className="font-serif text-3xl">Discuss your business</h2>
          <p className="my-5 max-w-2xl leading-7 text-slate-700">
            Tell us how you keep your books today and what you would like help
            with. We confirm availability, the entities and returns covered, and
            the fees in writing before work begins.
          </p>
          <Link
            href="/tax-opportunity-scan?service=accounting"
            className="font-semibold underline underline-offset-4"
          >
            Start the assessment
          </Link>
        </div>
      </section>
      <DisclosureFooter />
    </main>
  );
}
