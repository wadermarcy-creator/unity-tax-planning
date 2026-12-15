export const vaultCategories = {
  bank_statement: "Bank statements",
  credit_card_statement: "Credit card statements",
  receipt: "Receipts",
  w2: "W-2s",
  form_1099: "1099s",
  schedule_k1: "K-1s",
  tax_return: "Tax returns",
  profit_and_loss: "Profit and loss statements",
  balance_sheet: "Balance sheets",
  cash_flow: "Cash flow reports",
  tax_planning_report: "Tax planning reports",
  business_document: "Business documents",
  engagement_agreement: "Engagement agreements",
  other: "Other documents",
} as const;

export type VaultCategory = keyof typeof vaultCategories;
export const MAX_VAULT_BYTES = 3 * 1024 * 1024;

export type VaultDocument = {
  id: string;
  display_name: string;
  category: VaultCategory;
  tax_year: number;
  status: "quarantined" | "available" | "rejected" | "deleting" | "deleted";
  created_at: string;
  request_id: string | null;
  requires_publication: boolean;
  published: boolean;
  retain_until: string | null;
  legal_hold: boolean;
};
export type VaultRequest = {
  id: string;
  title: string;
  category: VaultCategory;
  tax_year: number;
  due_on: string | null;
  status: string;
};
