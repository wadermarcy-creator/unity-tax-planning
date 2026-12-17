// Proposed service terms for public inquiries. Billing uses the signed engagement.
export const bookkeepingMonthlyFee = 599;

export const businessMemberships = [
  {
    name: "Business Essential",
    monthlyFee: 799,
    onboardingFee: 750,
    features: [
      "Monthly bookkeeping and bank reconciliation",
      "Monthly financial statements",
      "Annual tax preparation within the agreed scope",
      "Annual proactive tax strategy review",
      "Secure client portal",
    ],
  },
  {
    name: "Business Advanced",
    monthlyFee: 1299,
    onboardingFee: 1500,
    features: [
      "Everything in Business Essential",
      "Quarterly tax strategy meetings and estimated tax projections",
      "Entity structure analysis",
      "Business owner retirement strategies",
      "Quarterly financial performance reviews",
    ],
  },
  {
    name: "Business Private",
    monthlyFee: 1999,
    startingAt: true,
    onboardingFee: null,
    features: [
      "Everything in Business Advanced",
      "Complex business accounting within the agreed scope",
      "Monthly strategy meetings and cash flow analysis",
      "Owner compensation planning",
      "Business succession and exit planning",
    ],
  },
] as const;
