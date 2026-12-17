import Link from "next/link";
import { ArrowRight, ArrowUpRight, BookOpen, ChartNoAxesCombined, Check, FileText } from "lucide-react";
import Navbar from "@/components/Navbar";
import DisclosureFooter from "@/components/DisclosureFooter";
import { bookkeepingMonthlyFee, businessMemberships } from "@/lib/business-memberships";
import { dollars, pricingCategories, taxMemberships } from "@/lib/service-pricing";
import styles from "./pricing.module.css";

const icons = { preparation: FileText, planning: ChartNoAxesCombined, accounting: BookOpen };

const filingOptions = [
  {
    name: "Individuals & families",
    description: "Tell us whether you file on your own or jointly, which states you file in and what kinds of income you receive.",
    inquiry: "Individual or family tax preparation",
    action: "Request a personal quote",
  },
  {
    name: "Business returns",
    description: "Share your business structure, number of entities and filing states. Let us know if you’d like a quote for your personal return too.",
    inquiry: "Business tax preparation",
    action: "Request a business quote",
  },
];

const reviews = [
  {
    name: "Tax Blind Spot Review",
    price: "From $995",
    description: "Review your prior return and current income to identify opportunities you may have missed.",
  },
  {
    name: "Comprehensive Tax Planning Review",
    price: "From $3,500",
    description: "Look at how your business, investments, retirement income and giving affect each other.",
  },
  {
    name: "Advanced Planning & Family Office Coordination",
    price: "Custom quote",
    description: "Coordinate with your advisers on large gains, business sales or estate planning.",
  },
];

function InquiryLink({ subject, children }: { subject: string; children: string }) {
  return (
    <a
      className={styles.button}
      href={`mailto:wade@unitytaxplanning.com?subject=${encodeURIComponent(subject + " inquiry")}`}
    >
      {children} <ArrowUpRight size={17} aria-hidden="true" />
    </a>
  );
}

function TaxPreparation() {
  return (
    <section aria-labelledby="filing-heading">
      <h2 id="filing-heading">Tax preparation by quote</h2>
      <p className={styles.intro}>
        You can request a quote for a single tax season. We’ll confirm the returns covered and the fee before work begins.
      </p>
      <div className={styles.quotes}>
        {filingOptions.map((option) => (
          <article className={styles.card} key={option.name}>
            <h3>{option.name}</h3>
            <p>{option.description}</p>
            <InquiryLink subject={option.inquiry}>{option.action}</InquiryLink>
          </article>
        ))}
      </div>
      <p className={styles.note}>
        Email a brief description only. Please keep tax documents, Social Security numbers and account details out of email.
      </p>
    </section>
  );
}

function MembershipGrid({ business }: { business: boolean }) {
  const memberships = business ? businessMemberships : taxMemberships;
  const initialFee = business ? "onboarding fee" : "initial strategy fee";

  return (
    <div className={styles.memberships}>
      {memberships.map((plan) => (
        <article className={styles.card} key={plan.name}>
          <h3>{plan.name}</h3>
          <p className={styles.price}>
            {"startingAt" in plan && plan.startingAt && "From "}
            <strong>{dollars.format(plan.monthlyFee)}</strong> / month
          </p>
          <p className={styles.setup}>
            {plan.onboardingFee === null ? "Custom" : dollars.format(plan.onboardingFee)} {initialFee}
          </p>
          <ul>
            {plan.features.map((feature) => (
              <li key={feature}>
                <Check size={17} strokeWidth={2} aria-hidden="true" />
                {feature}
              </li>
            ))}
          </ul>
          {business ? (
            <InquiryLink subject={plan.name}>{`Ask about ${plan.name}`}</InquiryLink>
          ) : (
            <Link className={styles.button} href="/tax-opportunity-scan">
              Discuss {plan.name} <ArrowRight size={17} aria-hidden="true" />
            </Link>
          )}
        </article>
      ))}
    </div>
  );
}

function Accounting() {
  return (
    <div className={styles.accounting}>
      <p className={styles.terms}>
        <strong>Proposed rates.</strong> We’ll confirm availability, scope and final fees in writing.
      </p>
      <section className={styles.standalone} aria-labelledby="bookkeeping-heading">
        <div>
          <h2 id="bookkeeping-heading">Standalone bookkeeping</h2>
          <p>Monthly transaction review, bank reconciliations and financial statements. You can keep your tax preparer.</p>
        </div>
        <p className={styles.price}>From <strong>{dollars.format(bookkeepingMonthlyFee)}</strong> / month</p>
        <InquiryLink subject="Standalone bookkeeping">Ask about bookkeeping</InquiryLink>
      </section>
      <section id="business-memberships" aria-labelledby="business-heading">
        <h2 id="business-heading">Business memberships</h2>
        <p className={styles.intro}>
          Each membership combines monthly bookkeeping, annual tax preparation and year-round planning.
        </p>
        <MembershipGrid business />
      </section>
    </div>
  );
}

function TaxPlanning() {
  return (
    <>
      <section id="memberships" aria-labelledby="planning-heading">
        <h2 id="planning-heading">Tax planning memberships</h2>
        <p className={styles.intro}>
          Each membership includes annual tax preparation within the agreed scope, plus planning throughout the year.
        </p>
        <MembershipGrid business={false} />
        <p className={styles.note}>
          We confirm the initial strategy fee, monthly fee, filing scope and coordination with any Unity Financial Planning Group services in writing.
          Additional entities, states, complex filings, bookkeeping, amended returns and tax representation may cost extra.
        </p>
      </section>
      <section className={styles.projects} aria-labelledby="reviews-heading">
        <h2 id="reviews-heading">One-time tax planning</h2>
        <p className={styles.intro}>Choose a focused review for a specific decision. Filing requires a separate agreement.</p>
        <dl>
          {reviews.map((review) => (
            <div key={review.name}>
              <dt>{review.name}</dt>
              <dd>{review.description}</dd>
              <dd className={styles.reviewFee}>{review.price}</dd>
            </div>
          ))}
        </dl>
        <Link className={styles.button} href="/tax-opportunity-scan">
          Discuss a one-time review <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>
    </>
  );
}

type PricingPageProps = {
  searchParams: Promise<{ service?: string | string[] }>;
};

export default async function PricingPage({ searchParams }: PricingPageProps) {
  const { service } = await searchParams;
  const category = service === "preparation" || service === "accounting" ? service : "planning";

  return (
    <>
      <Navbar />
      <main className={styles.page}>
        <h1>Services <em>&amp;</em> pricing</h1>
        <nav className={styles.categories} aria-label="Pricing categories">
          {pricingCategories.map(({ id, name, href }) => {
            const Icon = icons[id];
            return (
              <Link key={id} href={href} scroll={false} aria-current={category === id ? "page" : undefined}>
                <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
                <span>{name}</span>
              </Link>
            );
          })}
        </nav>
        {category === "preparation" && <TaxPreparation />}
        {category === "planning" && <TaxPlanning />}
        {category === "accounting" && <Accounting />}
        <aside className={styles.help} aria-label="More about pricing">
          <details>
            <summary>How do tax preparation and planning differ?</summary>
            <p>
              Preparation covers the income, deductions and credits you report on your return.
              Planning looks ahead at decisions such as a Roth conversion, a sale, a charitable gift or a change in retirement income.
              We can review the options with you and coordinate with your CPA.
            </p>
          </details>
          <details>
            <summary>Can I keep my CPA?</summary>
            <p>Yes. We’ll agree on who handles your books, tax returns and planning before work begins.</p>
          </details>
          <details>
            <summary>What if I need more help than I expected?</summary>
            <p>We’ll discuss any changes to the work and fees with you before expanding the engagement.</p>
          </details>
          <details>
            <summary>Does a plan guarantee tax savings?</summary>
            <p>Tax results depend on your circumstances and the steps you take. We can’t guarantee a particular outcome. Investment advisory services require a separate agreement.</p>
          </details>
          <div className={styles.links}>
            <Link href="/faq">All FAQs</Link>
            <Link href="/how-it-works">How planning works</Link>
            <Link href="/tax-opportunity-scan">Start a free tax assessment</Link>
          </div>
        </aside>
      </main>
      <DisclosureFooter />
    </>
  );
}
