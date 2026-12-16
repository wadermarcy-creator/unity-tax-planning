export const accountingServiceChoice = "Accounting and bookkeeping";

export const accountingQuestions = [
  {
    field: "bookkeeping_status",
    label: "How current are your business records?",
    options: [
      "Reconciled through last month",
      "One to three months behind",
      "More than three months behind",
      "Starting a new set of books",
      "Unsure",
    ],
  },
  {
    field: "accounting_priority",
    label: "What accounting help would be most useful?",
    options: [
      "Monthly bookkeeping and reconciliation",
      "Monthly statements and performance reviews",
      "Bookkeeping with tax preparation and planning",
      "Catch-up work",
      "Help defining the scope",
    ],
  },
] as const;
