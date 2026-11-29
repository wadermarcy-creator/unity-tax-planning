export type Cornerstone = {sections: string[][]; table: string[][]; faq: string[][]; sources: string[][]};
export const cornerstone: Record<string, Cornerstone> = {
  "business-tax-planning": {
    "sections": [
      [
        "Start with a profit forecast",
        "A useful tax plan starts with a reliable picture of the business. Separate gross receipts from operating expenses, owner draws, loan repayments and capital purchases. Owner withdrawals generally do not determine taxable profit for a sole proprietor. Reconcile the books and project the remaining months of the year before evaluating deductions.",
        "Build a baseline showing federal and state income taxes, employment taxes, estimated payments and cash reserves. Then compare proposed changes against that baseline. A strategy that lowers this year's tax bill but leaves the business unable to meet payroll is not a successful outcome."
      ],
      [
        "Evaluate LLC and S corporation taxation",
        "An LLC is a legal structure, not a single federal tax classification. A single-member LLC is generally disregarded for federal income tax purposes unless it elects another classification. An eligible business may elect S corporation treatment, but the election changes payroll, reporting and administrative obligations.",
        "An owner who performs services for an S corporation generally must receive reasonable compensation before taking non-wage distributions. Compare the total cost of payroll, employment taxes, accounting, state obligations and any effect on retirement contributions and the qualified business income deduction. Do not choose an arbitrary salary solely to minimize taxes."
      ],
      [
        "Choose a retirement plan that fits the business",
        "A SEP IRA may be administratively straightforward, but employer contributions for eligible employees can affect cost. An individual 401(k) may suit an owner-only business, subject to eligibility and contribution rules. A cash balance plan can support substantial retirement funding in suitable circumstances, but requires actuarial design and ongoing funding commitments.",
        "Compare plans using employee census data, owner age, compensation, expected profitability and existing retirement arrangements. A contribution that reduces current taxable income may defer rather than eliminate tax. Consider future distributions and whether the business can sustain contributions in a weaker year."
      ],
      [
        "Review equipment and vehicle purchases",
        "Depreciation, Section 179 and bonus depreciation can change the timing of deductions for eligible property. Eligibility depends on the property, acquisition and placed-in-service dates, business use and applicable tax rules. Financing a purchase does not remove the need to evaluate cash flow.",
        "Maintain mileage and business-use records for vehicles. Personal use is not a business deduction, and changes in use may trigger recapture. Compare the after-tax cost of buying now, buying later or keeping existing equipment. A deduction is worth only a fraction of the expenditure in most circumstances."
      ],
      [
        "Family employment and accountable reimbursements",
        "Hiring family members can be legitimate when the work is real, compensation is reasonable and payroll records support the arrangement. Employment tax treatment depends on the relationship, age and entity structure. Child labor rules also apply. Do not treat an allowance or personal expense as wages.",
        "An accountable reimbursement arrangement can help eligible employees receive reimbursement for documented business expenses. Business connection, substantiation and return of excess advances matter. A sole proprietor cannot simply reimburse themselves as their own employee."
      ],
      [
        "Qualified business income and estimated payments",
        "Eligible pass-through owners may qualify for a qualified business income deduction, subject to taxable income, business type and other limitations. Retirement contributions, compensation and other deductions can interact with the calculation. Model these together rather than adding independent savings estimates.",
        "Review estimated payments after major changes in profit. Federal and Georgia obligations should be evaluated separately, including any applicable entity-level elections. A payment schedule is a cash-flow tool, not a substitute for calculating the underlying liability."
      ],
      [
        "Hypothetical case: $500,000 in business profit",
        "Assume a Georgia owner has $750,000 in revenue and $250,000 in operating expenses, before any new planning decisions. The resulting $500,000 profit is a starting point, not a final taxable-income figure. Assume no other employees for the initial retirement-plan discussion; verify that assumption before implementation.",
        "Compare the existing entity treatment with an eligible S election, retirement funding and documented business expenses. If an eligible additional $50,000 deduction were fully usable at an assumed 30% marginal income tax rate, the illustrative immediate income tax reduction would be $15,000. This is arithmetic, not a tax projection: employment taxes, deduction interactions, state taxes and future distributions are excluded.",
        "The next step is to obtain actual compensation data, employee census, tax returns, cash needs and a retirement plan illustration. Only then can the owner decide which strategies justify their cost and complexity."
      ]
    ],
    "table": [
      [
        "Decision",
        "Potential benefit",
        "Key constraint"
      ],
      [
        "S election",
        "Different employment tax treatment",
        "Reasonable pay and administration"
      ],
      [
        "Retirement plan",
        "Current deduction where eligible",
        "Funding and employee coverage"
      ],
      [
        "Equipment",
        "Accelerated deduction where eligible",
        "Business use and cash cost"
      ],
      [
        "Family payroll",
        "Compensation for real work",
        "Documentation and payroll rules"
      ]
    ],
    "faq": [
      [
        "Can I deduct every business purchase?",
        "No. Business purpose, substantiation, capitalization rules and applicable limitations determine treatment."
      ],
      [
        "Is an S corporation always better?",
        "No. Compare total taxes and recurring costs at realistic compensation levels."
      ],
      [
        "Can I establish a retirement plan after year-end?",
        "Some deadlines extend beyond year-end, but rules differ by plan and contribution type. Confirm before acting."
      ],
      [
        "Does tax planning replace my CPA?",
        "No. A coordinated plan should identify who handles projections, implementation and filing."
      ],
      [
        "When should I start?",
        "Before major purchases, compensation decisions or transactions, with periodic reviews throughout the year."
      ]
    ],
    "sources": [
      [
        "IRS S corporations",
        "https://www.irs.gov/businesses/small-businesses-self-employed/s-corporations"
      ],
      [
        "IRS retirement plans",
        "https://www.irs.gov/retirement-plans"
      ],
      [
        "IRS Publication 946",
        "https://www.irs.gov/publications/p946"
      ],
      [
        "Georgia Department of Revenue",
        "https://dor.georgia.gov/"
      ]
    ]
  },
  "roth-conversion-planning": {
    "sections": [
      [
        "Understand what a conversion changes",
        "A conversion generally transfers assets from a traditional retirement account to a Roth IRA. Pretax amounts are generally included in taxable income in the conversion year. Qualified Roth distributions may be tax-free, and Roth IRAs generally do not require lifetime minimum distributions for their original owners.",
        "The decision is not simply whether tax-free growth sounds attractive. Compare the tax paid today with the tax that might otherwise be paid later, taking account of investment growth, spending and the source of cash used to pay the conversion tax."
      ],
      [
        "Identify a potential conversion window",
        "The years after retirement but before Social Security benefits and required minimum distributions begin may offer a period of lower taxable income. Other households have pensions, rental income or continued employment that reduce this opportunity.",
        "Create a year-by-year income forecast. Include ordinary income, capital gains, deductions, Social Security, pensions and expected distributions. Evaluate a series of partial conversions rather than assuming the entire account should be converted at once."
      ],
      [
        "Consider Medicare and other income-sensitive costs",
        "A conversion can increase modified adjusted gross income and affect Medicare income-related monthly adjustment amounts, generally using income from two years earlier. Before Medicare eligibility, income may affect marketplace health insurance subsidies.",
        "Additional income can also change the taxation of Social Security benefits or the rate applied to capital gains. The relevant cost is the total incremental tax and benefit impact, not merely the published ordinary income bracket."
      ],
      [
        "Account for IRA basis and distribution rules",
        "If you have nondeductible traditional IRA contributions, the taxable portion of a conversion generally reflects the aggregate basis and value of traditional, SEP and SIMPLE IRAs under applicable pro-rata rules. Review Form 8606 and prior records.",
        "Required minimum distributions generally cannot be converted. Roth distribution rules include separate five-year considerations, and early withdrawals may have additional tax consequences. Conversions generally cannot be undone by recharacterization."
      ],
      [
        "Choose how to pay the tax",
        "Using outside cash to pay conversion taxes may allow more retirement assets to remain invested, but reduces liquid reserves. Withholding from the converted account reduces the amount reaching the Roth and can create additional consequences for younger investors.",
        "Compare the alternatives using the same assumptions about returns, inflation and spending. Keep sufficient cash for emergencies and near-term expenses rather than maximizing conversion size at the expense of financial flexibility."
      ],
      [
        "Hypothetical case: a $2 million traditional IRA",
        "Assume a retired household has a $2 million pretax IRA and sufficient taxable savings to cover living expenses. Compare no conversion, a $50,000 conversion and a $100,000 conversion. If the entire conversion is taxable and the assumed incremental income tax rate is 25%, the illustrative tax costs are $0, $12,500 and $25,000 respectively.",
        "These figures are not actual bracket calculations and exclude state taxes, Medicare premiums and other interactions. The household should compare projected future required distributions, survivor tax brackets and after-tax inheritance under multiple return and longevity assumptions.",
        "A conversion is not inherently a tax saving. If the future effective rate would be lower, paying tax now may be less attractive. Revisit the decision annually rather than committing to a fixed schedule regardless of changing circumstances."
      ]
    ],
    "table": [
      [
        "Approach",
        "Potential advantage",
        "Tradeoff"
      ],
      [
        "No conversion",
        "Preserves current liquidity",
        "Future taxable distributions"
      ],
      [
        "Partial conversion",
        "Controls current taxable income",
        "Requires annual modeling"
      ],
      [
        "Large conversion",
        "Moves more assets to Roth",
        "Potential bracket and premium increases"
      ]
    ],
    "faq": [
      [
        "Is a Roth conversion tax-free?",
        "Generally not for pretax amounts; basis may affect the taxable portion."
      ],
      [
        "Can I convert after retirement?",
        "Yes, subject to applicable account and distribution rules."
      ],
      [
        "Can I convert my RMD?",
        "Generally no; satisfy the required distribution before converting eligible amounts."
      ],
      [
        "Does a conversion affect Medicare?",
        "It can increase income used to determine income-related premiums."
      ],
      [
        "Is there a universal best conversion amount?",
        "No. The appropriate amount depends on income, liquidity, future rates and goals."
      ]
    ],
    "sources": [
      [
        "IRS Publication 590-A",
        "https://www.irs.gov/publications/p590a"
      ],
      [
        "IRS Publication 590-B",
        "https://www.irs.gov/publications/p590b"
      ],
      [
        "IRS Form 8606",
        "https://www.irs.gov/forms-pubs/about-form-8606"
      ],
      [
        "Social Security Medicare premiums",
        "https://www.ssa.gov/medicare/"
      ]
    ]
  },
  "selling-a-business-tax-planning": {
    "sections": [
      [
        "Begin before the transaction becomes binding",
        "A sale is often the largest financial event in an owner's life. Tax planning should begin while alternatives remain available, not after the purchase agreement has been signed. Engage transaction counsel and a tax professional early.",
        "Identify ownership structure, tax basis, debt, prior depreciation, shareholder agreements and expected deal terms. The buyer's preferred structure may differ from the seller's preferred tax outcome. Negotiation should focus on after-tax economics, not just headline price."
      ],
      [
        "Compare asset and equity transactions",
        "An asset sale may allocate consideration among inventory, equipment, real estate, goodwill and other assets. Different allocations may create ordinary income, depreciation recapture or capital gain. Buyers and sellers may have reporting obligations for applicable asset acquisitions.",
        "An equity sale can have different treatment depending on entity type and elections. Corporate-level and shareholder-level taxes may both matter for some structures. Do not assume all proceeds qualify for long-term capital gains treatment."
      ],
      [
        "Evaluate payment timing and credit risk",
        "An installment sale may allow eligible gain to be recognized as payments are received. Some income, including certain recapture, may be recognized immediately. Interest and special rules can affect the result.",
        "Deferred payments introduce buyer credit risk and reduce immediate liquidity. Review collateral, guarantees, payment terms and the consequences of default. A tax deferral is not necessarily worth accepting an unsecured promise."
      ],
      [
        "Explore charitable planning carefully",
        "Owners with genuine charitable objectives may consider gifts of eligible appreciated interests before a sale. The timing, valuation, transfer restrictions, recipient eligibility and assignment-of-income doctrine are important.",
        "A gift made after the right to sale proceeds has effectively become fixed may not produce the intended result. Coordinate legal advice and qualified appraisal requirements. Donated assets are no longer available for personal spending."
      ],
      [
        "Plan state taxes and post-sale income",
        "State residency, business operations and sourcing rules may affect tax liability. A move alone does not necessarily eliminate state tax on a business sale. Review obligations in every relevant jurisdiction.",
        "Set aside cash for taxes, debt repayment and transaction expenses before investing proceeds. Establish a spending plan, emergency reserves, investment policy and estate planning review. The goal is to turn concentrated business wealth into sustainable financial resources."
      ],
      [
        "Hypothetical case: a $5 million sale",
        "Assume an owner receives a $5 million equity purchase offer, has $1 million of adjusted basis and incurs $200,000 of selling expenses assumed to reduce gain. Simplified gain would be $3.8 million before other adjustments. At an assumed 25% effective tax rate on that gain, illustrative tax would be $950,000.",
        "This is not a transaction tax estimate. Actual treatment may involve ordinary income, multiple jurisdictions, different rates, entity-level taxes, debt and other adjustments. Compare cash at closing with deferred payments using after-tax cash flow and risk, not merely the timing of reported gain.",
        "Before signing, obtain a transaction-specific tax model and coordinate the purchase agreement with the legal and financial teams."
      ]
    ],
    "table": [
      [
        "Structure",
        "Potential advantage",
        "Key concern"
      ],
      [
        "Cash at closing",
        "Immediate liquidity",
        "Concentrated tax year"
      ],
      [
        "Installment payments",
        "Possible eligible gain deferral",
        "Credit risk and exceptions"
      ],
      [
        "Equity rollover",
        "Continued investment exposure",
        "Eligibility and concentration risk"
      ]
    ],
    "faq": [
      [
        "Is the entire sale price taxable?",
        "Not necessarily. Basis, expenses and transaction structure affect taxable gain."
      ],
      [
        "Can I defer all gain through installments?",
        "No. Eligibility and exceptions must be evaluated."
      ],
      [
        "Can I donate shares after agreeing to sell?",
        "Timing is critical; obtain legal and tax advice before a binding commitment."
      ],
      [
        "Does moving states eliminate tax?",
        "Not necessarily; residency and sourcing rules both matter."
      ],
      [
        "When should planning begin?",
        "Ideally well before negotiations become binding."
      ]
    ],
    "sources": [
      [
        "IRS Publication 537",
        "https://www.irs.gov/publications/p537"
      ],
      [
        "IRS Form 8594",
        "https://www.irs.gov/forms-pubs/about-form-8594"
      ],
      [
        "IRS Publication 561",
        "https://www.irs.gov/publications/p561"
      ]
    ]
  },
  "tax-planning-vs-tax-preparation": {
    "sections": [
      [
        "Two complementary services",
        "Tax preparation turns records of completed transactions into required tax returns. It involves gathering documents, applying filing rules, reconciling payments and reporting income and deductions. Accurate filing remains essential even when a household has a sophisticated financial plan.",
        "Tax planning looks forward. It evaluates decisions that may affect future tax liabilities, cash flow and financial goals. The two services complement each other; planning without accurate records is unreliable, and preparation alone may occur too late to change certain transactions."
      ],
      [
        "What proactive planning actually involves",
        "Start with the most recent returns and a current-year income projection. Identify changes in employment, business profit, investments, family circumstances and retirement plans. Establish a baseline before comparing alternatives.",
        "A useful deliverable identifies assumptions, estimated tax effects, implementation deadlines, costs and the person responsible for each action. It should distinguish tax deferral from permanent reductions and acknowledge uncertainty about future law and income."
      ],
      [
        "Create a year-round review calendar",
        "Early in the year, reconcile prior-year results and update withholding or estimated payments. Midyear, review profit, compensation, investment gains and retirement contributions. Before year-end, revisit decisions with deadlines that cannot be extended.",
        "After filing, compare actual results with projections and investigate material differences. A recurring relationship is most valuable when the client has changing circumstances or multiple decisions requiring coordination."
      ],
      [
        "Coordinate with existing professionals",
        "A financial planner may model retirement income and investment decisions, while a tax professional validates tax treatment and prepares returns. Attorneys handle legal documents and transaction structures. Clarify roles rather than assuming one professional performs every function.",
        "Share relevant information through secure channels and obtain appropriate permission before exchanging client records. Confirm who will implement each recommendation and who will monitor deadlines."
      ],
      [
        "Choose between one-time and ongoing services",
        "A one-time engagement may fit a specific question such as a business sale, conversion or major capital gain. Ongoing planning may be more useful for variable business income, recurring equity compensation or a multiyear retirement strategy.",
        "Compare scope, fees, included returns, meeting frequency and implementation support. A lower fee is not necessarily better if essential work is excluded, and a subscription is not necessary for every household."
      ],
      [
        "Hypothetical case: a changing income year",
        "Assume a household expects $200,000 of income but receives an additional $100,000 bonus late in the year. A preparation-only review after year-end can report the bonus correctly. A proactive review before year-end may identify withholding gaps, eligible contributions or other decisions still available.",
        "If an additional eligible $10,000 deduction were fully usable at an assumed 30% marginal income tax rate, the immediate illustrative reduction would be $3,000. That is not a guaranteed result; eligibility, limits, state taxes and interactions matter.",
        "The value of planning also includes avoiding surprises, preserving liquidity and coordinating decisions. Measure the service against its scope and realistic outcomes, not a promise that fees will always be recovered through savings."
      ]
    ],
    "table": [
      [
        "Feature",
        "Preparation",
        "Planning"
      ],
      [
        "Timing",
        "Typically after transactions",
        "Before and during decisions"
      ],
      [
        "Primary output",
        "Tax returns",
        "Projections and action plan"
      ],
      [
        "Focus",
        "Accurate reporting",
        "Evaluating alternatives"
      ],
      [
        "Review cadence",
        "Filing cycle",
        "As circumstances warrant"
      ]
    ],
    "faq": [
      [
        "Do I need both services?",
        "Many households benefit from both, but the appropriate scope depends on complexity."
      ],
      [
        "Can planning guarantee savings?",
        "No. Outcomes depend on facts, law and implementation."
      ],
      [
        "Is annual tax preparation included in Unity memberships?",
        "Annual preparation is included subject to the selected membership's scope; additional returns or complex work may cost extra."
      ],
      [
        "Can I keep my CPA?",
        "Yes, coordination can be arranged with your permission and agreed scope."
      ],
      [
        "What should I bring to a review?",
        "Recent returns, income projections, account statements and details of upcoming financial decisions."
      ]
    ],
    "sources": [
      [
        "IRS withholding estimator",
        "https://www.irs.gov/individuals/tax-withholding-estimator"
      ],
      [
        "IRS filing resources",
        "https://www.irs.gov/filing"
      ],
      [
        "IRS estimated taxes",
        "https://www.irs.gov/payments/estimated-taxes"
      ]
    ]
  },
  "high-income-tax-planning": {
    "sections": [
      [
        "Build a complete income picture",
        "High earners often receive income from multiple sources: salary, bonuses, equity awards, investments and business interests. Each may have different withholding, timing and tax treatment. Start with a consolidated forecast rather than reviewing each account independently.",
        "Reconcile expected income with pay statements, brokerage records and employer award documents. Estimate federal and state liabilities and compare them with withholding and estimated payments. Preserve liquidity for obligations before making additional investments."
      ],
      [
        "Understand equity compensation",
        "Restricted stock units generally create compensation income when settled, while nonqualified stock options generally create compensation income at exercise. Incentive stock options can involve alternative minimum tax and holding-period requirements. Specific award terms and circumstances matter.",
        "Review vesting and exercise schedules, expiration dates, trading restrictions and concentration risk. Tax efficiency should not override the need to diversify or meet near-term cash needs. Coordinate with employer policies and qualified tax professionals."
      ],
      [
        "Review retirement and deferred compensation",
        "Evaluate available workplace retirement contributions, employer matching and eligible health savings accounts. Traditional and Roth contributions have different current and future tax consequences. Income and plan rules affect eligibility and contribution limits.",
        "Nonqualified deferred compensation can introduce employer credit risk and restrictions on payment elections. Review the plan documents before making irrevocable decisions. Do not assume every deferral is appropriate simply because current income is high."
      ],
      [
        "Manage investment gains and losses",
        "Review realized and unrealized gains across accounts, including holding periods and cost basis. Tax-loss harvesting may offset eligible gains, subject to wash-sale rules and other limitations. Investment suitability remains the primary consideration.",
        "The net investment income tax may apply to certain investment income when applicable income thresholds are exceeded. Model capital gains together with ordinary income rather than assuming a single tax rate applies to every sale."
      ],
      [
        "Consider charitable giving and liquidity events",
        "If charitable giving is already part of your goals, donating eligible appreciated assets may be worth evaluating. Deduction limits, holding periods, valuation and substantiation requirements affect the outcome. A gift is an irrevocable transfer, not a way to retain personal wealth.",
        "Plan large stock sales, bonuses and business distributions before the transaction where possible. Coordinate estimated payments, cash reserves and investment decisions to avoid forced sales when taxes become due."
      ],
      [
        "Hypothetical case: $350,000 household income",
        "Assume a household earns $250,000 in salary and receives $100,000 in equity compensation. If withholding attributable to the equity income is $22,000 and its actual incremental tax cost is assumed to be $32,000, the illustrative shortfall is $10,000. These are assumed amounts, not statutory withholding rates or a tax calculation.",
        "Review whether additional withholding or estimated payments are appropriate, then evaluate eligible retirement contributions and the timing of discretionary investment sales. Compare the after-tax cash available under each alternative.",
        "A comprehensive strategy should also address concentrated employer stock, insurance needs, retirement goals and estate planning. A tax-efficient decision is only useful if it supports the household's broader financial objectives."
      ]
    ],
    "table": [
      [
        "Income source",
        "Planning focus",
        "Risk to review"
      ],
      [
        "Salary and bonus",
        "Withholding and projections",
        "Unexpected balance due"
      ],
      [
        "Equity awards",
        "Vesting and exercise timing",
        "Concentration and AMT"
      ],
      [
        "Investment gains",
        "Basis and holding periods",
        "Market risk and NIIT"
      ],
      [
        "Deferred compensation",
        "Payment elections",
        "Employer credit risk"
      ]
    ],
    "faq": [
      [
        "Does high income prevent retirement contributions?",
        "Not universally. Eligibility depends on the account and plan rules."
      ],
      [
        "Are RSUs and stock options taxed the same?",
        "No. Award type and timing affect treatment."
      ],
      [
        "Can tax-loss harvesting eliminate all taxes?",
        "No. Losses are subject to offset rules and limitations."
      ],
      [
        "Should I hold employer stock to avoid tax?",
        "Not automatically; compare concentration risk with the tax cost of selling."
      ],
      [
        "How often should I update projections?",
        "After significant compensation or investment changes and periodically throughout the year."
      ]
    ],
    "sources": [
      [
        "IRS Publication 525",
        "https://www.irs.gov/publications/p525"
      ],
      [
        "IRS Topic 427",
        "https://www.irs.gov/taxtopics/tc427"
      ],
      [
        "IRS net investment income tax",
        "https://www.irs.gov/individuals/net-investment-income-tax"
      ],
      [
        "IRS Publication 550",
        "https://www.irs.gov/publications/p550"
      ]
    ]
  }
};
