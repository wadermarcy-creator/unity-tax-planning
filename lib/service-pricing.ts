export const taxMemberships = [
  {
    name: "Essential",
    monthlyFee: 199,
    onboardingFee: 500,
    features: [
      "Federal and one state individual return",
      "Annual tax strategy review",
      "Two planning meetings a year",
      "Tax law updates",
      "Email support",
    ],
  },
  {
    name: "Advanced",
    monthlyFee: 499,
    onboardingFee: 1500,
    features: [
      "Federal and one state individual return, plus one business return within the agreed scope",
      "Quarterly planning meetings",
      "Tax projections",
      "Help putting your strategy into practice",
      "Coordination with your CPA",
    ],
  },
  {
    name: "Private Advisory",
    monthlyFee: 999,
    onboardingFee: null,
    features: [
      "Individual and business returns within the agreed scope",
      "Complex business and personal tax planning",
      "Monthly strategy meetings",
      "Transaction planning",
      "Priority access",
    ],
  },
] as const;

export const pricingCategories = [
  { id: "preparation", name: "Tax preparation", href: "/pricing?service=preparation" },
  { id: "planning", name: "Tax planning", href: "/pricing" },
  { id: "accounting", name: "Accounting & bookkeeping", href: "/pricing?service=accounting" },
] as const;

export const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
