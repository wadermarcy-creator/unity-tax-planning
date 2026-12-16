import Link from "next/link";
import { businessMemberships } from "@/lib/business-memberships";

const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export default function BusinessMemberships() {
  return (
    <section
      id="business-memberships"
      aria-labelledby="business-heading"
      className="scroll-mt-6 border-y border-[#ded7ca] bg-white px-6 py-14 text-[#10243b]"
    >
      <div className="mx-auto max-w-7xl">
        <h2 id="business-heading" className="font-serif text-4xl sm:text-5xl">
          Accounting &amp; tax advisory memberships
        </h2>
        <p className="mt-5 max-w-3xl leading-7 text-slate-700">
          Proposed pricing for businesses seeking monthly accounting and
          year-round tax planning. We confirm availability, filing scope,
          onboarding needs and final fees in writing before you enroll.
        </p>
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {businessMemberships.map((plan) => (
            <article
              key={plan.name}
              className="flex flex-col border border-[#ded7ca] bg-[#f8f5ef] p-7"
            >
              <h3 className="font-serif text-3xl">{plan.name}</h3>
              <p className="mt-5">
                {plan.onboardingFee === null && "From "}
                <strong className="text-3xl">
                  {dollars.format(plan.monthlyFee)}
                </strong>{" "}
                / month
              </p>
              <p className="mt-2 font-medium text-[#725a2c]">
                {plan.onboardingFee === null
                  ? "Custom onboarding fee"
                  : `${dollars.format(plan.onboardingFee)} onboarding`}
              </p>
              <ul className="my-6 list-disc space-y-2 border-t border-[#ded7ca] pt-5 pl-5 text-slate-700 marker:text-[#806330]">
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>
              <Link
                href="/tax-opportunity-scan?service=accounting"
                className="mt-auto font-semibold underline underline-offset-4"
              >
                Discuss {plan.name}
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
