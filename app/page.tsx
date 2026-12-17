import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import DisclosureFooter from "@/components/DisclosureFooter";
import Navbar from "@/components/Navbar";
import { defaultSharingImage } from "@/lib/metadata";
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

const serviceEmail = "mailto:wade@unitytaxplanning.com";
const services = [
  {
    title: "Tax preparation",
    description: "Filing on your own or with a spouse? We help individuals and families prepare their annual returns. Business owners can ask about coordinating personal and business filings.",
    href: serviceEmail + "?subject=Tax%20preparation%20inquiry",
    link: "Email about filing",
  },
  {
    title: "Tax planning",
    description: "Before you sell a business, draw from retirement accounts, or receive a large bonus, we can estimate the tax impact and help you compare your options.",
    href: "/tax-opportunity-scan",
    link: "Start the tax assessment",
  },
  {
    title: "Accounting & bookkeeping",
    description: "If you run a business, ask about monthly transaction review, bank reconciliations, and financial statements. We’ll discuss what your books need and confirm availability and fees.",
    href: serviceEmail + "?subject=Monthly%20bookkeeping%20inquiry",
    link: "Email about bookkeeping",
  },
];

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
                <a className={styles.button} href="#services">Explore services <span aria-hidden="true">↓</span></a>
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
              {services.map((service) => (
                <article key={service.title} className={styles.service}>
                  <h3>{service.title}</h3>
                  <p>{service.description}</p>
                  <Link className={styles.serviceLink} href={service.href}>
                    {service.link} <span aria-hidden="true">→</span>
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
                <Link href="/pricing">Compare planning fees <span aria-hidden="true">→</span></Link>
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
