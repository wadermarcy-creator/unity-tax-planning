import { listVaultItems } from "./vault-client";
import { getPortalClient } from "./client";

export const kindLabels = {
  question: "Accounting question",
  transaction: "Transaction",
  thread: "Conversation",
  task: "Action item",
  document_request: "Document request",
  bookkeeping: "Bookkeeping",
  tax_prep: "Return preparation",
  tax_strategy: "Tax strategy",
  estimated_payment: "Estimated payment",
  deadline: "Deadline",
  appointment: "Appointment",
  service: "Completed service",
};
export const statusLabels = {
  open: "Open",
  answered: "Answered",
  under_review: "Under review",
  resolved: "Resolved",
};
export type Kind = keyof typeof kindLabels;
export type Status = keyof typeof statusLabels;
export type PortalRole = "client" | "professional" | "admin";
export type WorkItem = {
  id: string;
  kind: Kind;
  title: string;
  description: string;
  status: Status;
  due_date: string | null;
  amount_cents: number | null;
  transaction_date: string | null;
  merchant: string | null;
  account_last4: string | null;
  proposed_category: string | null;
  unread: boolean;
  updated_at: string;
};
export type WorkEntry = {
  id: string;
  author_id: string;
  author_role: PortalRole;
  body: string;
  document_id: string | null;
  status_after: Status | null;
  created_at: string;
};
export type WorkReport = {
  id: string;
  period: string;
  document_id: string;
  net_cents: number;
  revenue_cents: number;
  expenses_cents: number;
  approved_at: string;
};
export type VaultChoice = {
  id: string;
  display_name: string;
  category: string;
  tax_year: number;
  requires_publication?: boolean;
  published?: boolean;
};
export type RealizedSavings = {
  tax_year: number;
  period_end: string;
  amount_cents: number;
  source_note: string;
  document_id: string;
  report_name: string;
  approved_at: string;
};
export type WorkspaceData = {
  realized_savings: RealizedSavings[];
  items: WorkItem[];
  total: number;
  unread: number;
  due: number;
  questions: number;
  next_actions: Pick<
    WorkItem,
    "id" | "title" | "kind" | "due_date" | "status"
  >[];
  appointments: Pick<WorkItem, "title" | "due_date">[];
  progress: Pick<WorkItem, "title" | "kind" | "status" | "due_date">[];
  reports: WorkReport[];
  report_documents: VaultChoice[];
};
export type Workload = {
  entity_id: string;
  entity_name: string;
  overdue: number;
  unanswered: number;
  month_due: number;
  month_completed: number;
  next_due: string | null;
};
export const panels = {
  Overview: null,
  Unread: ["unread"],
  Accounting: ["question", "transaction", "bookkeeping", "document_request"],
  "Tax center": [
    "tax_prep",
    "tax_strategy",
    "estimated_payment",
    "deadline",
    "document_request",
  ],
  Messages: ["thread"],
  "Tasks & services": [
    "task",
    "appointment",
    "service",
    "deadline",
    "document_request",
  ],
  Reports: null,
} satisfies Record<string, string[] | null>;
export type Panel = keyof typeof panels;

const moneyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
export const money = (cents: number) => moneyFormatter.format(cents / 100);
export const dateLabel = (iso: string) =>
  new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
export const monthLabel = (iso: string) =>
  new Date(iso.slice(0, 7) + "-01T12:00:00Z").toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  });

export async function workflowRpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await getPortalClient().rpc(name, args);
  if (error)
    throw new Error(
      "The request could not be completed. Refresh and check your access before trying again.",
    );
  return data as T;
}
export async function availableDocuments(
  entityId: string,
): Promise<VaultChoice[]> {
  return listVaultItems(entityId, "available");
}
