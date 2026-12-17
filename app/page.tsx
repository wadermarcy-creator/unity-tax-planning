import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import DisclosureFooter from "@/components/DisclosureFooter";
import Navbar from "@/components/Navbar";
import { bookkeepingMonthlyFee, businessMemberships } from "@/lib/business-memberships";
import { defaultSharingImage } from "@/lib/metadata";
import { dollars, pricingCategories, taxMemberships } from "@/lib/service-pricing";
import styles from "./home.module.css";

const title = "Tax Preparation, Planning & Bookkeeping | Unity Tax & Accounting";
const description =
  "Individual and family tax returns, year-round tax planning, and monthly bookkeeping for business owners. Find the right service from Unity Tax & Accounting.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    title,
    description,
    url: "/",
    siteName: "Unity Tax & Accounting",
    type: "website",
    images: [defaultSharingImage],
  },
  twitter: { card: "summary_large_image", title, description, images: [defaultSharingImage] },
};

const services = {
  preparation: {
    description: "Get help preparing your individual, joint or business return. We’ll review the type of return and states involved before quoting a fee.",
    price: "Quoted per return",
    link: "Request a filing quote",
  },
  planning: {
    description: "Compare the tax impact of a business sale, retirement withdrawals or a bonus. Choose a one-time review or year-round planning with annual tax preparation.",
    price: `Memberships from ${dollars.format(taxMemberships[0].monthlyFee)}/month plus an initial fee`,
    link: "Compare planning fees",
  },
  accounting: {
    description: `Choose monthly bookkeeping on its own or get bookkeeping, tax preparation and planning together with Business Essential for ${dollars.format(businessMemberships[0].monthlyFee)}/month plus onboarding.`,
    price: `Proposed rates from ${dollars.format(bookkeepingMonthlyFee)}/month for bookkeeping`,
    link: "Compare business plans",
  },
};

export default function Home() {
  return (
    <>
      <Navbar />
      <main className={styles.home}>
        <section className={styles.hero} aria-labelledby="welcome-heading">
          <div className={styles.heroInner}>
            <div className={styles.intro}>
              <p className={styles.eyebrow}>For individuals, families &amp; business owners</p>
              <h1 id="welcome-heading">Tax preparation,<br />planning &amp;<br /><em>bookkeeping.</em></h1>
              <p className={styles.lead}>
                Get help with this year’s return, understand what you owe before a big decision,
                or keep your business books current month by month.
              </p>
              <div className={styles.actions}>
                <a className={styles.button} href="#services">Services &amp; pricing <span aria-hidden="true">↓</span></a>
                <a className={styles.textLink} href="https://calendly.com/wade-unitytaxplanning/30min">Book a tax review</a>
              </div>
            </div>
            <div className={styles.photograph}>
              <Image src="/accounting-desk.webp" alt="" fill preload sizes="(min-width: 1344px) 576px, (min-width: 800px) 45vw, 100vw" />
            </div>
          </div>
        </section>

        <section id="services" className={styles.services} aria-labelledby="services-heading">
          <div className={styles.sectionInner}>
            <h2 id="services-heading">How can we help?</h2>
            <div className={styles.serviceGrid}>
              {pricingCategories.map(({ id, name, href }) => (
                <article key={id} className={styles.service}>
                  <h3>{name}</h3>
                  <p>{services[id].description}</p>
                  <strong className={styles.servicePrice}>{services[id].price}</strong>
                  <Link className={styles.serviceLink} href={href}>
                    {services[id].link} <span aria-hidden="true">→</span>
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="memberships" className={styles.planning} aria-labelledby="planning-heading">
          <div className={styles.planningInner}>
            <div>
              <p className={styles.eyebrow}>Year-round tax planning</p>
              <h2 id="planning-heading">Your taxes deserve a strategy. <em>Not just a return.</em></h2>
            </div>
            <div className={styles.planningDetail}>
              <p>A one-time review can help you weigh a decision like selling your business. An ongoing membership pairs annual tax preparation with planning conversations throughout the year.</p>
              <div className={styles.planningLinks}>
                <Link href="/tax-opportunity-scan">Start the tax assessment <span aria-hidden="true">→</span></Link>
                <Link href="/example-plans">Browse sample tax plans <span aria-hidden="true">→</span></Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <DisclosureFooter />
    </>
  );
}
