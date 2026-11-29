"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clipboard,
  ClipboardList,
  Download,
  Flame,
  Mail,
  Phone,
  RefreshCw,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Users,
} from "lucide-react";
import Header from "@/components/mission-control/Header";
import {
  UnityAIInsight,
  UnityBadge,
  UnityButton,
  UnityCard,
  UnityCardHeader,
  UnityEmptyState,
  UnityMetricCard,
  UnityPageHero,
  useToast,
} from "@/components/ui";
import { supabase } from "@/lib/supabase";

type LeadRecord = Record<string, any>;

type BriefOpportunity = {
  id: string;
  name: string;
  email: string;
  phone: string;
  occupation: string;
  stage: string;
  score: number;
  projectedRevenue: number;
  createdAt?: string;
  recommendation: string;
};


function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(value?: string) {
  if (!value) return "Unknown";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown";

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);
}

function getLeadName(lead: LeadRecord) {
  return (
    lead.full_name ||
    lead.name ||
    [lead.first_name, lead.last_name].filter(Boolean).join(" ") ||
    lead.email ||
    "Unnamed Prospect"
  );
}

function getLeadEmail(lead: LeadRecord) {
  return lead.email || lead.email_address || lead.contact_email || "";
}

function getLeadPhone(lead: LeadRecord) {
  return lead.phone || lead.phone_number || lead.mobile || lead.cell || "";
}

function getLeadOccupation(lead: LeadRecord) {
  return (
    lead.occupation ||
    lead.profession ||
    lead.job_title ||
    lead.industry ||
    "Occupation not provided"
  );
}

function getLeadIncome(lead: LeadRecord) {
  const possibleValues = [
    lead.income,
    lead.annual_income,
    lead.household_income,
    lead.estimated_income,
  ];

  for (const value of possibleValues) {
    const match = String(value || "").match(/([0-9,.]+)\s*([kKmM])?/);
    const parsed = match ? Number(match[1].replace(/,/g,"")) * (match[2]?.toLowerCase() === "m" ? 1000000 : match[2]?.toLowerCase() === "k" ? 1000 : 1) : 0;
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  return 0;
}

function calculateLeadScore(lead: LeadRecord) {
  let score = 35;
  const income = getLeadIncome(lead);
  const text = JSON.stringify(lead).toLowerCase();

  if (income >= 500000) score += 25;
  else if (income >= 300000) score += 20;
  else if (income >= 200000) score += 14;
  else if (income >= 100000) score += 8;

  if (text.includes("business") || text.includes("owner")) score += 12;
  if (text.includes("rental") || text.includes("real estate")) score += 10;
  if (text.includes("stock") || text.includes("rsu") || text.includes("capital gain")) score += 8;
  if (text.includes("retire") || text.includes("ira") || text.includes("401")) score += 8;
  if (text.includes("charity") || text.includes("donor") || text.includes("daf")) score += 5;
  if (text.includes("estate") || text.includes("trust")) score += 5;

  return Math.min(score, 100);
}

// Illustrative first-year contract value, not booked or collected revenue.
function getProjectedRevenue(score: number, income: number) {
  if (score >= 130 && income >= 500000) return 999 * 12; // Custom setup fee excluded
  if (score >= 100) return 1500 + 499 * 12;
  return 500 + 199 * 12;
}

function getStoredStage(lead: LeadRecord) {
  return lead.status || lead.pipeline_stage || lead.stage || lead.lead_status || "";
}

function assignStage(lead: LeadRecord, score: number) {
  const storedStage = String(getStoredStage(lead)).toLowerCase();

  if (storedStage === "closed" || storedStage === "lost") return "Closed";
  if (storedStage === "contacted") return "Contacted";
  if (storedStage === "discovery") return "Discovery";
  if (storedStage === "reviewing") return "Qualified";
  if (storedStage.includes("completed") || storedStage.includes("archived")) return "Completed / Archived";
  if (storedStage.includes("hazel")) return "Sent to Hazel";
  if (storedStage.includes("won") || storedStage.includes("client")) return "Won";
  if (storedStage.includes("proposal")) return "Proposal Sent";
  if (storedStage.includes("meeting") || storedStage.includes("scheduled")) return "Meeting Scheduled";
  if (storedStage.includes("qualified")) return "Qualified";
  if (storedStage.includes("new")) return "New Assessment";
  if (score >= 80) return "Qualified";
  return "New Assessment";
}

function getRecommendation(stage: string, score: number) {
  if (stage === "New Assessment") {
    return score >= 80
      ? "Review today. This prospect is likely worth moving forward."
      : "Review and decide whether this prospect is a fit.";
  }

  if (stage === "Contacted") return "Review prior outreach and follow-up timing.";
  if (stage === "Discovery") return "Confirm objectives and prepare scope.";
  if (stage === "Qualified") return "Schedule the strategy conversation and prepare outreach.";
  if (stage === "Meeting Scheduled") return "Generate the AI meeting brief before the call.";
  if (stage === "Proposal Sent") return "Follow up with a clear next step and address likely objections.";
  if (stage === "Won") return "Begin onboarding and prepare Hazel handoff.";
  if (stage === "Sent to Hazel") return "Track planning progress and implementation tasks.";
  return "Review next best action.";
}

function mapLeadToBriefOpportunity(lead: LeadRecord): BriefOpportunity {
  const score = Number(lead.lead_score ?? 0);
  const income = getLeadIncome(lead);
  const stage = assignStage(lead, score);

  return {
    id: String(lead.id),
    name: getLeadName(lead),
    email: getLeadEmail(lead),
    phone: getLeadPhone(lead),
    occupation: getLeadOccupation(lead),
    stage,
    score,
    projectedRevenue: getProjectedRevenue(score, income),
    createdAt: lead.created_at || lead.submitted_at || lead.inserted_at,
    recommendation: getRecommendation(stage, score),
  };
}

function getScoreTone(score: number): "emerald" | "blue" | "yellow" | "slate" {
  if (score >= 90) return "emerald";
  if (score >= 80) return "blue";
  if (score >= 70) return "yellow";
  return "slate";
}

function getStageTone(stage: string): "blue" | "violet" | "emerald" | "yellow" | "slate" {
  if (stage === "New Assessment") return "blue";
  if (stage === "Qualified") return "yellow";
  if (stage === "Meeting Scheduled") return "violet";
  if (stage === "Proposal Sent") return "violet";
  if (stage === "Won") return "emerald";
  return "slate";
}

function getMailToLink(opportunity: BriefOpportunity) {
  const subject = encodeURIComponent("Unity Tax Planning Follow-Up");
  const body = encodeURIComponent(
    `Hi ${opportunity.name},\n\nI reviewed your tax planning assessment and noticed a few areas that may be worth discussing. Would you be open to scheduling a strategy conversation?\n\nBest,\nWade`,
  );

  return opportunity.email ? `mailto:${opportunity.email}?subject=${subject}&body=${body}` : "/mission-control/client-copilot";
}

function createBriefText(opportunity: BriefOpportunity) {
  return [
    `Prospect: ${opportunity.name}`,
    `Occupation: ${opportunity.occupation}`,
    `Stage: ${opportunity.stage}`,
    `Priority Score: ${opportunity.score}`,
    `Estimated First-Year Contract Value: ${formatCurrency(opportunity.projectedRevenue)}`,
    `Recommended Action: ${opportunity.recommendation}`,
  ].join("\n");
}

function csvEscape(value: string | number) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

function exportCsv(filename: string, rows: BriefOpportunity[]) {
  const headers = [
    "Name",
    "Email",
    "Phone",
    "Occupation",
    "Stage",
    "Priority Score",
    "Estimated First-Year Contract Value",
    "Submitted",
    "Recommended Action",
  ];

  const body = rows.map((row) =>
    [
      row.name,
      row.email,
      row.phone,
      row.occupation,
      row.stage,
      row.score,
      row.projectedRevenue,
      row.createdAt || "",
      row.recommendation,
    ]
      .map(csvEscape)
      .join(","),
  );

  const csv = [headers.map(csvEscape).join(","), ...body].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function FocusCard({
  opportunity,
  onCopyBrief,
}: {
  opportunity: BriefOpportunity;
  onCopyBrief: (opportunity: BriefOpportunity) => void;
}) {
  return (
    <UnityCard>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-2xl font-black text-white">{opportunity.name}</h3>
            <UnityBadge tone={getScoreTone(opportunity.score)}>{opportunity.score}</UnityBadge>
            <UnityBadge tone={getStageTone(opportunity.stage)}>{opportunity.stage}</UnityBadge>
          </div>

          <p className="mt-3 text-sm font-bold text-slate-400">{opportunity.occupation}</p>

          <div className="mt-4 flex flex-wrap gap-4 text-sm text-slate-500">
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-4 w-4" />
              Submitted {formatDate(opportunity.createdAt)}
            </span>

            <span className="inline-flex items-center gap-2 text-emerald-300">
              <CircleDollarSign className="h-4 w-4" />
              {formatCurrency(opportunity.projectedRevenue)} projected
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:min-w-[19rem] lg:grid-cols-1 xl:grid-cols-2">
          <UnityButton href="/mission-control/client-copilot">
            Open Copilot <ArrowRight className="h-4 w-4" />
          </UnityButton>

          <UnityButton href="/mission-control/assessments" variant="secondary">
            Review Assessment
          </UnityButton>

          <UnityButton onClick={() => onCopyBrief(opportunity)} variant="secondary">
            <Clipboard className="h-4 w-4" />
            Copy Brief
          </UnityButton>

          <UnityButton href={getMailToLink(opportunity)} variant="ai">
            <Mail className="h-4 w-4" />
            Email
          </UnityButton>
        </div>
      </div>

      <div className="mt-6">
        <UnityAIInsight title="Recommended Action">{opportunity.recommendation}</UnityAIInsight>
      </div>
    </UnityCard>
  );
}

export default function MissionControlMorningBriefPage() {
  const toast = useToast();
  const [opportunities, setOpportunities] = useState<BriefOpportunity[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  async function loadBrief() {
    setIsLoading(true);

    const { data, error } = await supabase
      .from("tax_leads")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error(error);
      setOpportunities([]);
      setIsLoading(false);
      toast.error({
        title: "Morning Brief Failed",
        description: "Could not load Mission Control data.",
      });
      return;
    }

    const mapped = (data || [])
      .map((lead) => mapLeadToBriefOpportunity(lead as LeadRecord))
      .sort((a, b) => b.score - a.score);

    setOpportunities(mapped);
    setIsLoading(false);
  }

  useEffect(() => {
    loadBrief();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeOpportunities = useMemo(
    () => opportunities.filter((opportunity) => !["Completed / Archived","Closed","Won","Sent to Hazel"].includes(opportunity.stage)),
    [opportunities],
  );

  const topFocus = activeOpportunities[0];

  const priorityOpportunities = useMemo(
    () => activeOpportunities.filter((opportunity) => opportunity.score >= 80).slice(0, 5),
    [activeOpportunities],
  );

  const proposalOpportunities = useMemo(
    () => activeOpportunities.filter((opportunity) => opportunity.stage === "Proposal Sent"),
    [activeOpportunities],
  );

  const meetingOpportunities = useMemo(
    () => activeOpportunities.filter((opportunity) => opportunity.stage === "Meeting Scheduled"),
    [activeOpportunities],
  );

  const qualifiedOpportunities = useMemo(
    () => activeOpportunities.filter((opportunity) => opportunity.stage === "Qualified"),
    [activeOpportunities],
  );

  const pipelineRevenue = useMemo(
    () => activeOpportunities.reduce((sum, opportunity) => sum + opportunity.projectedRevenue, 0),
    [activeOpportunities],
  );

  const expectedRevenue = Math.round(activeOpportunities.reduce((sum, opportunity) => sum + opportunity.projectedRevenue * (({ "Won": 1, "Sent to Hazel": 1, "Proposal Sent": 0.65, "Meeting Scheduled": 0.45, "Qualified": 0.3 } as Record<string, number>)[opportunity.stage] ?? 0.15), 0));
  const archivedCount = opportunities.length - activeOpportunities.length;
  const priorityScore = topFocus?.score || 0;
  const nextAction = topFocus
    ? `Start with ${topFocus.name}. ${topFocus.recommendation}`
    : "Create assessment volume and campaign activity to seed the pipeline.";

  async function copyText(text: string, successTitle: string, successDescription: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success({
        title: successTitle,
        description: successDescription,
      });
    } catch (error) {
      console.error(error);
      toast.error({
        title: "Copy Failed",
        description: "The text could not be copied to your clipboard.",
      });
    }
  }

  function handleCopyBrief(opportunity: BriefOpportunity) {
    copyText(
      createBriefText(opportunity),
      "Brief Copied",
      `${opportunity.name}'s executive brief is ready to paste.`,
    );
  }

  function handleCopyExecutiveSummary() {
    const summary = [
      "Unity Tax Mission Control Morning Brief",
      `Active Opportunities: ${activeOpportunities.length}`,
      `Priority Leads: ${priorityOpportunities.length}`,
      `Priority Score: ${priorityScore}`,
      `Estimated First-Year Contract Value: ${formatCurrency(pipelineRevenue)}`,
      `Expected Close Estimate: ${formatCurrency(expectedRevenue)}`,
      `Recommended Action: ${nextAction}`,
    ].join("\n");

    copyText(summary, "Executive Summary Copied", "Mission Control summary is ready to paste.");
  }

  function handleExportActive() {
    exportCsv("unity-tax-active-opportunities.csv", activeOpportunities);
    toast.success({
      title: "Export Ready",
      description: "Active opportunities CSV has been downloaded.",
    });
  }

  return (
    <div className="min-h-screen">
      <Header title="Command Center" subtitle="Your daily priorities and open opportunities." />
      <main className="space-y-6 px-4 py-6 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-300">{isLoading ? "Loading assessments…" : "Based on the latest 100 assessments. Closed, archived and converted leads excluded."}</p>
          <div className="flex flex-wrap gap-2"><UnityButton variant="secondary" onClick={loadBrief}>Refresh</UnityButton><UnityButton variant="secondary" onClick={handleCopyExecutiveSummary}>Copy brief</UnityButton><UnityButton variant="secondary" onClick={handleExportActive}>Export CSV</UnityButton></div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <UnityMetricCard label="New assessments" value={isLoading ? "—" : String(activeOpportunities.filter(o=>o.stage==="New Assessment").length)} detail="Awaiting review" tone="blue" icon={<ClipboardList className="h-5 w-5"/>}/>
          <UnityMetricCard label="Open opportunities" value={isLoading ? "—" : String(activeOpportunities.length)} detail="Active prospect pipeline" tone="blue" icon={<Users className="h-5 w-5"/>}/>
          <UnityMetricCard label="Potential first-year fees" value={isLoading ? "—" : formatCurrency(pipelineRevenue)} detail="Illustrative membership estimates" tone="emerald" icon={<CircleDollarSign className="h-5 w-5"/>}/>
          <UnityMetricCard label="Weighted pipeline" value={isLoading ? "—" : formatCurrency(expectedRevenue)} detail="Assumed stage probabilities, not booked revenue" tone="yellow" icon={<TrendingUp className="h-5 w-5"/>}/>
        </div>
        <div className="grid gap-5 xl:grid-cols-[2fr_1fr]">
          <UnityCard>
            <UnityCardHeader eyebrow="Daily priorities" title="Prospects to review" description="Ranked by stored assessment score." action={<UnityButton href="/mission-control/assessments" variant="secondary">All assessments</UnityButton>}/>
            <div className="mt-4 divide-y divide-white/10">
              {isLoading ? <p className="py-4 text-slate-300">Loading…</p> : activeOpportunities.length===0 ? <UnityEmptyState title="No open opportunities" description="New assessments will appear here."/> : activeOpportunities.slice(0,5).map(o=><div key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-semibold text-white">{o.name} <span className="ml-2 text-[#d6bc87]">{o.score}</span></p><p className="mt-1 text-sm text-slate-300">{o.stage} · {o.recommendation}</p></div><UnityButton href={"/mission-control/assessments/"+encodeURIComponent(o.id)} variant="secondary">Review <ArrowRight className="h-4 w-4"/></UnityButton></div>)}
            </div>
          </UnityCard>
          <UnityCard>
            <UnityCardHeader eyebrow="Workflow" title="Pipeline attention"/>
            <div className="mt-4 space-y-4 text-slate-200">
              <p>Proposals outstanding: <strong>{proposalOpportunities.length}</strong></p>
              <p>Meetings scheduled: <strong>{meetingOpportunities.length}</strong></p>
              <p>Qualified for review: <strong>{qualifiedOpportunities.length}</strong></p>
              <UnityButton href="/mission-control/pipeline">Open pipeline</UnityButton>
            </div>
          </UnityCard>
        </div>
        <UnityCard><UnityCardHeader eyebrow="Revenue" title="Membership pricing" description="Actual MRR and ARR are not yet connected to signed contracts or billing."/><div className="mt-4 grid gap-4 sm:grid-cols-3">{[["Essential","$199/mo","$500 setup"],["Advanced","$499/mo","$1,500 setup"],["Private","$999/mo","Custom setup"]].map(([name,price,setup])=><div key={name} className="rounded-lg border border-white/10 p-4"><p className="text-[#d6bc87]">{name}</p><p className="text-xl font-semibold text-white">{price}</p><p className="text-sm text-slate-300">{setup}</p></div>)}</div><div className="mt-4"><UnityButton href="/mission-control/revenue" variant="secondary">Revenue intelligence</UnityButton></div></UnityCard>
      </main>
    </div>
  );
}
