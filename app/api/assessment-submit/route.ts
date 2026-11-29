import "server-only";
import {createHmac} from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
type AssessmentEmailPayload = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  householdIncome?: string;
  investableAssets?: string;
  retirementAssets?: string;
  planningGoal?: string;
  desiredService?: string;
  urgency?: string;
  referralSource?: string;
  leadScore?: number;
  leadGrade?: string;
  qualificationProfile?: string;
  qualificationIncome?: string;
  qualificationAssets?: string;
  qualificationConcern?: string;
  qualificationTeam?: string;
  selectedTopics?: string[];
  concernSummary?: string;
  calendlyLink?: string;
};

const calendlyLink = "https://calendly.com/wade-unitytaxplanning/30min";
const internalAlertEmail =
  process.env.UNITY_TAX_INTERNAL_EMAIL || "wade@unitytaxplanning.com";
const fromEmail =
  process.env.UNITY_TAX_FROM_EMAIL ||
  "Wade Marcy <info@unitytaxplanning.com>";
const replyToEmail =
  process.env.UNITY_TAX_REPLY_TO_EMAIL || "wade@unitytaxplanning.com";

function clean(value: unknown) {
  return String(value || "").trim();
}

function getFullName(payload: AssessmentEmailPayload) {
  const fullName = `${clean(payload.firstName)} ${clean(payload.lastName)}`.trim();
  return fullName || "New assessment submitter";
}

function escapeHtml(value: unknown) {
  return clean(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatTextValue(value: unknown) {
  const cleaned = clean(value);
  return cleaned || "Not provided";
}

function formatHtmlValue(value: unknown) {
  return escapeHtml(formatTextValue(value));
}

function buildProspectText(payload: AssessmentEmailPayload) {
  const firstName = clean(payload.firstName) || "there";
  const bookingLink = clean(payload.calendlyLink) || calendlyLink;

  return [
    `Hi ${firstName},`,
    "",
    "Thanks for completing the Unity Tax Opportunity Scan.",
    "",
    "I received your assessment and will review the information you submitted. If you would like to talk through it, here is the scheduling link:",
    bookingLink,
    "",
    "On the call, we will usually look at income, investments, retirement accounts, business ownership, capital gains, and any major planning decisions coming up.",
    "",
    "This review is educational and does not create a client relationship. No tax, legal, or investment advice is provided until your situation is reviewed in more detail and an engagement is accepted.",
    "",
    "Thanks,",
    "",
    "Wade Marcy",
    "Unity Tax Planning",
  ].join("\n");
}

function buildProspectHtml(payload: AssessmentEmailPayload) {
  const firstName = escapeHtml(clean(payload.firstName) || "there");
  const bookingLink = clean(payload.calendlyLink) || calendlyLink;

  return `
    <div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#111827;background:#ffffff;margin:0;padding:0;">
      <p>Hi ${firstName},</p>

      <p>Thanks for completing the Unity Tax Opportunity Scan.</p>

      <p>I received your assessment and will review the information you submitted. If you would like to talk through it, here is the scheduling link:</p>

      <p><a href="${escapeHtml(bookingLink)}" style="color:#2563eb;text-decoration:underline;">${escapeHtml(bookingLink)}</a></p>

      <p>On the call, we will usually look at income, investments, retirement accounts, business ownership, capital gains, and any major planning decisions coming up.</p>

      <p style="font-size:13px;color:#4b5563;line-height:1.5;">This review is educational and does not create a client relationship. No tax, legal, or investment advice is provided until your situation is reviewed in more detail and an engagement is accepted.</p>

      <p>Thanks,</p>

      <p>Wade Marcy<br />Unity Tax Planning</p>
    </div>
  `;
}

function buildInternalText(payload: AssessmentEmailPayload) {
  const topics = Array.isArray(payload.selectedTopics)
    ? payload.selectedTopics.join(", ")
    : "Not provided";

  return [
    "New Unity Tax Opportunity Scan submitted",
    "",
    `Name: ${getFullName(payload)}`,
    `Email: ${formatTextValue(payload.email)}`,
    `Phone: ${formatTextValue(payload.phone)}`,
    `Lead score: ${formatTextValue(payload.leadScore)}`,
    `Lead grade: ${formatTextValue(payload.leadGrade)}`,
    `Household income: ${formatTextValue(payload.householdIncome)}`,
    `Investable assets: ${formatTextValue(payload.investableAssets)}`,
    `Retirement assets: ${formatTextValue(payload.retirementAssets)}`,
    `Planning goal: ${formatTextValue(payload.planningGoal)}`,
    `Service interest: ${formatTextValue(payload.desiredService)}`,
    `Urgency: ${formatTextValue(payload.urgency)}`,
    `Referral source: ${formatTextValue(payload.referralSource)}`,
    `Qualification profile: ${formatTextValue(payload.qualificationProfile)}`,
    `Qualification team: ${formatTextValue(payload.qualificationTeam)}`,
    `Selected topics: ${topics || "Not provided"}`,
    "",
    "Concern summary:",
    formatTextValue(payload.concernSummary),
    "",
    "Mission Control: https://www.unitytaxplanning.com/mission-control/assessments",
  ].join("\n");
}

function buildInternalHtml(payload: AssessmentEmailPayload) {
  const topics = Array.isArray(payload.selectedTopics)
    ? payload.selectedTopics.join(", ")
    : "Not provided";

  const rows = [
    ["Name", getFullName(payload)],
    ["Email", payload.email],
    ["Phone", payload.phone],
    ["Lead score", payload.leadScore],
    ["Lead grade", payload.leadGrade],
    ["Household income", payload.householdIncome],
    ["Investable assets", payload.investableAssets],
    ["Retirement assets", payload.retirementAssets],
    ["Planning goal", payload.planningGoal],
    ["Service interest", payload.desiredService],
    ["Urgency", payload.urgency],
    ["Referral source", payload.referralSource],
    ["Qualification profile", payload.qualificationProfile],
    ["Qualification income", payload.qualificationIncome],
    ["Qualification assets", payload.qualificationAssets],
    ["Qualification concern", payload.qualificationConcern],
    ["Qualification team", payload.qualificationTeam],
    ["Selected topics", topics],
  ];

  return `
    <div style="margin:0;padding:0;background:#020617;font-family:Arial,Helvetica,sans-serif;color:#e2e8f0;">
      <div style="max-width:720px;margin:0 auto;padding:32px 20px;">
        <div style="background:#0f172a;border:1px solid #1e293b;border-radius:24px;padding:32px;box-shadow:0 20px 40px rgba(0,0,0,0.35);">
          <p style="margin:0 0 12px;font-size:12px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:#93c5fd;">New Assessment</p>
          <h1 style="margin:0 0 20px;font-size:28px;line-height:1.15;color:#ffffff;">New Unity Tax Opportunity Scan submitted</h1>
          <div style="display:block;margin:0 0 22px;">
            ${rows
              .map(
                ([label, value]) => `
                  <div style="border-bottom:1px solid #1e293b;padding:12px 0;">
                    <div style="font-size:11px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#64748b;">${escapeHtml(label)}</div>
                    <div style="margin-top:4px;font-size:15px;line-height:1.6;color:#f8fafc;">${formatHtmlValue(value)}</div>
                  </div>
                `,
              )
              .join("")}
          </div>
          <div style="border-radius:18px;background:#020617;border:1px solid #1e293b;padding:18px;margin:0 0 24px;">
            <p style="margin:0 0 8px;font-size:12px;font-weight:800;letter-spacing:0.14em;text-transform:uppercase;color:#93c5fd;">Concern Summary</p>
            <pre style="white-space:pre-wrap;margin:0;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.7;color:#cbd5e1;">${escapeHtml(payload.concernSummary)}</pre>
          </div>
          <p style="margin:0;">
            <a href="https://www.unitytaxplanning.com/mission-control/assessments" style="display:inline-block;border-radius:16px;background:#2563eb;color:#ffffff;font-size:15px;font-weight:800;text-decoration:none;padding:14px 22px;">Open Mission Control</a>
          </p>
        </div>
      </div>
    </div>
  `;
}

async function sendResendEmail(input: {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromEmail,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      reply_to: input.replyTo || replyToEmail,
    }),
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Resend email failed: ${details}`);
  }

  return response.json();
}


export async function POST(request: Request) {
  try {
    if (!request.headers.get("content-type")?.includes("application/json")) return NextResponse.json({ok:false},{status:415});
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) return NextResponse.json({ok:false},{status:403});
    const reader = request.body?.getReader();
    if (!reader) return NextResponse.json({ok:false},{status:400});
    const decoder = new TextDecoder(); let raw = ""; let bytes = 0;
    for (;;) { const {done,value}=await reader.read(); if(done)break; bytes+=value.byteLength; if(bytes>24000){await reader.cancel();return NextResponse.json({ok:false},{status:413});} raw+=decoder.decode(value,{stream:true}); }
    raw+=decoder.decode();
    let body; try { body=JSON.parse(raw); } catch { return NextResponse.json({ok:false},{status:400}); }
    if (!body || typeof body !== "object" || !body.fields || typeof body.fields !== "object" || !body.qualification || typeof body.qualification !== "object") return NextResponse.json({ok:false},{status:400});
    if (body.fields.website_url) return NextResponse.json({ok:false},{status:400});
    const fieldsAllowed: Record<string,string[]> = {"household_income":["Under $150k","$150k - $250k","$250k - $500k","$500k - $1M","$1M+"],"investable_assets":["Under $250k","$250k - $500k","$500k - $1M","$1M - $5M","$5M+"],"retirement_assets":["Under $250k","$250k - $500k","$500k - $1M","$1M - $3M","$3M+"],"planning_goal":["Reduce lifetime taxes","Prepare for retirement","Improve business tax planning","Plan for a large sale or capital gain","Improve investment tax efficiency","Give to charity more efficiently","Coordinate tax, estate, and financial planning","I am not sure yet"],"desired_service":["Unity Tax Opportunity Assessment™","Comprehensive Tax Strategy Review","Advanced Planning or Family Office Coordination","I am not sure yet"],"urgency":["Within 30 days","Within 3 months","This year","Just exploring for now"],"referral_source":["Friend, family member, or client","Financial advisor","CPA or tax professional","Attorney","Google or another search engine","LinkedIn or social media","Unity Financial Planning Group","Other"]};
    const qualificationAllowed: Record<string,string[]> = {"profile":["Business owner","High-income W-2 professional","Real estate investor","Retired or approaching retirement","Other"],"income":["Under $150k","$150k - $250k","$250k - $500k","$500k - $1M","$1M+"],"assets":["Under $250k","$250k - $500k","$500k - $1M","$1M - $5M","$5M+"],"concern":["Paying too much in taxes","Business tax planning","Selling a business or asset","Retirement tax strategy","Capital gains","Estate or legacy planning","I am not sure yet"],"team":["CPA and financial advisor","CPA only","Financial advisor only","Neither"]};
    const formData = new FormData();
    const required = ["first_name","last_name","email","household_income","investable_assets","planning_goal","desired_service","urgency","biggest_tax_concern"];
    const optional = ["phone","retirement_assets","referral_source","business_owner","retiring_soon","charitable_giving","current_advisor","current_cpa","upcoming_sale","taxable_investments","large_retirement_accounts","estate_planning","stock_compensation"];
    for (const key of [...required,...optional]) {
      const value = body.fields?.[key];
      if (value === undefined && !required.includes(key)) continue;
      if (typeof value !== "string" || value.length > (key === "biggest_tax_concern" ? 4000 : 300) || (required.includes(key) && !value.trim())) return NextResponse.json({ok:false},{status:400});
      const trimmed=value.trim();
      if(fieldsAllowed[key] && trimmed && !fieldsAllowed[key].includes(trimmed)) return NextResponse.json({ok:false},{status:400});
      if (["business_owner","retiring_soon","charitable_giving","current_advisor","current_cpa","upcoming_sale","taxable_investments","large_retirement_accounts","estate_planning","stock_compensation"].includes(key) && trimmed !== "on") return NextResponse.json({ok:false},{status:400});
      formData.set(key,trimmed);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(formData.get("email")))) return NextResponse.json({ok:false},{status:400});
    const qualificationAnswers = {profile:"",income:"",assets:"",concern:"",team:""};
    for (const key of Object.keys(qualificationAnswers) as (keyof typeof qualificationAnswers)[]) {
      const value = body.qualification?.[key];
      if (typeof value !== "string" || !value.trim() || value.length > 120) return NextResponse.json({ok:false},{status:400});
      if (!qualificationAllowed[key].includes(value.trim())) return NextResponse.json({ok:false},{status:400});
      qualificationAnswers[key] = value.trim();
    }
  function calculateQualificationRating() {
    let score = 0;

    if (qualificationAnswers.profile === "Business owner") score += 30;
    if (qualificationAnswers.profile === "Real estate investor") score += 20;
    if (qualificationAnswers.profile === "High-income W-2 professional")
      score += 15;
    if (qualificationAnswers.profile === "Retired or approaching retirement")
      score += 15;

    if (qualificationAnswers.income === "$250k - $500k") score += 15;
    if (qualificationAnswers.income === "$500k - $1M") score += 25;
    if (qualificationAnswers.income === "$1M+") score += 35;

    if (qualificationAnswers.assets === "$500k - $1M") score += 10;
    if (qualificationAnswers.assets === "$1M - $5M") score += 25;
    if (qualificationAnswers.assets === "$5M+") score += 35;

    if (qualificationAnswers.concern === "Selling a business or asset")
      score += 25;
    if (qualificationAnswers.concern === "Business tax planning") score += 25;
    if (qualificationAnswers.concern === "Retirement tax strategy") score += 20;
    if (qualificationAnswers.concern === "Capital gains") score += 20;
    if (qualificationAnswers.concern === "Estate or legacy planning")
      score += 15;

    if (qualificationAnswers.team === "CPA and financial advisor") score += 10;
    if (qualificationAnswers.team === "CPA only") score += 8;

    return score;
  }

  function getQualificationLabel() {
    const score = calculateQualificationRating();

    if (score >= 90) return "Very High Planning Potential";
    if (score >= 65) return "High Planning Potential";
    if (score >= 40) return "Moderate Planning Potential";
    return "Early Planning Review";
  }

  function getSuggestedOpportunities() {
    const opportunities: string[] = [];

    if (qualificationAnswers.profile === "Business owner") {
      opportunities.push("Business tax strategy");
      opportunities.push("Retirement plan design");
      opportunities.push("Entity structure review");
    }

    if (qualificationAnswers.profile === "Real estate investor") {
      opportunities.push("Real estate tax planning");
      opportunities.push("Capital gains planning");
    }

    if (qualificationAnswers.concern === "Retirement tax strategy") {
      opportunities.push("Roth conversion planning");
      opportunities.push("RMD and income sequencing");
    }

    if (qualificationAnswers.concern === "Capital gains") {
      opportunities.push("Capital gains planning");
      opportunities.push("Charitable strategies");
    }

    if (qualificationAnswers.concern === "Selling a business or asset") {
      opportunities.push("Liquidity event planning");
      opportunities.push("Pre-sale tax strategy");
    }

    if (qualificationAnswers.concern === "Estate or legacy planning") {
      opportunities.push("Estate coordination");
      opportunities.push("Charitable and legacy planning");
    }

    if (opportunities.length === 0) {
      opportunities.push("Income tax planning");
      opportunities.push("Investment tax efficiency");
      opportunities.push("Long-term planning coordination");
    }

    return Array.from(new Set(opportunities)).slice(0, 5);
  }

  function calculateLeadScore(formData: FormData) {
    let score = calculateQualificationRating();

    const householdIncome = formData.get("household_income");
    const investableAssets = formData.get("investable_assets");
    const retirementAssets = formData.get("retirement_assets");
    const urgency = formData.get("urgency");
    const desiredService = formData.get("desired_service");

    if (householdIncome === "$250k - $500k") score += 10;
    if (householdIncome === "$500k - $1M") score += 20;
    if (householdIncome === "$1M+") score += 30;

    if (investableAssets === "$500k - $1M") score += 10;
    if (investableAssets === "$1M - $5M") score += 25;
    if (investableAssets === "$5M+") score += 40;

    if (retirementAssets === "$500k - $1M") score += 5;
    if (retirementAssets === "$1M - $3M") score += 15;
    if (retirementAssets === "$3M+") score += 25;

    if (formData.get("business_owner") === "on") score += 25;
    if (formData.get("retiring_soon") === "on") score += 20;
    if (formData.get("charitable_giving") === "on") score += 15;
    if (formData.get("upcoming_sale") === "on") score += 25;
    if (formData.get("taxable_investments") === "on") score += 10;
    if (formData.get("large_retirement_accounts") === "on") score += 15;
    if (formData.get("estate_planning") === "on") score += 10;

    if (formData.get("current_advisor") !== "on") score += 10;
    if (formData.get("current_cpa") === "on") score += 5;

    if (urgency === "Within 30 days") score += 15;
    if (urgency === "Within 3 months") score += 10;
    if (urgency === "This year") score += 5;

    if (desiredService === "Comprehensive Tax Strategy Review") score += 15;

    if (desiredService === "Advanced Planning or Family Office Coordination") {
      score += 25;
    }

    return score;
  }

  function calculateLeadGrade(score: number) {
    if (score >= 130) return "A+ Assessment";
    if (score >= 100) return "A Assessment";
    if (score >= 70) return "B Assessment";
    if (score >= 40) return "C Assessment";
    return "Nurture";
  }

  function getCheckedTopics(formData: FormData) {
    const topics: string[] = [];

    if (formData.get("business_owner") === "on") {
      topics.push("Business ownership");
    }

    if (formData.get("retiring_soon") === "on") {
      topics.push("Retiring within five years");
    }

    if (formData.get("charitable_giving") === "on") {
      topics.push("Charitable giving");
    }

    if (formData.get("upcoming_sale") === "on") {
      topics.push("Upcoming business, real estate, or stock sale");
    }

    if (formData.get("taxable_investments") === "on") {
      topics.push("Taxable investments");
    }

    if (formData.get("large_retirement_accounts") === "on") {
      topics.push("Large retirement accounts");
    }

    if (formData.get("estate_planning") === "on") {
      topics.push("Estate and legacy planning");
    }

    if (formData.get("stock_compensation") === "on") {
      topics.push("Stock options or equity compensation");
    }

    return topics;
  }

  function buildConcernSummary(formData: FormData) {
    const topics = getCheckedTopics(formData);

    const primaryConcern = String(
      formData.get("biggest_tax_concern") || "Not provided",
    );

    const planningGoal = String(
      formData.get("planning_goal") || "Not provided",
    );

    const retirementAssets = String(
      formData.get("retirement_assets") || "Not provided",
    );

    const desiredService = String(
      formData.get("desired_service") || "Not provided",
    );

    const urgency = String(formData.get("urgency") || "Not provided");

    const referralSource = String(
      formData.get("referral_source") || "Not provided",
    );

    return [
      "UNITY TAX OPPORTUNITY ASSESSMENT™",
      `QUALIFICATION PROFILE: ${qualificationAnswers.profile || "Not provided"}`,
      `QUALIFICATION INCOME: ${qualificationAnswers.income || "Not provided"}`,
      `QUALIFICATION ASSETS: ${qualificationAnswers.assets || "Not provided"}`,
      `QUALIFICATION CONCERN: ${qualificationAnswers.concern || "Not provided"}`,
      `QUALIFICATION TEAM: ${qualificationAnswers.team || "Not provided"}`,
      `PLANNING OPPORTUNITY RATING: ${getQualificationLabel()}`,
      `SUGGESTED AREAS: ${getSuggestedOpportunities().join(", ")}`,
      `PRIMARY CONCERN: ${primaryConcern}`,
      `PLANNING GOAL: ${planningGoal}`,
      `PLANNING TOPICS: ${
        topics.length > 0 ? topics.join(", ") : "None selected"
      }`,
      `RETIREMENT ASSETS: ${retirementAssets}`,
      `SERVICE INTEREST: ${desiredService}`,
      `URGENCY: ${urgency}`,
      `REFERRAL SOURCE: ${referralSource}`,
    ].join("\n\n");
  }


    const leadScore = calculateLeadScore(formData);
    const leadGrade = calculateLeadGrade(leadScore);
    const concernSummary = buildConcernSummary(formData);
    const fullLaunchPayload: Record<string, unknown> = {
      first_name: String(formData.get("first_name") || ""),
      last_name: String(formData.get("last_name") || ""),
      email: String(formData.get("email") || ""),
      phone: String(formData.get("phone") || ""),
      household_income: String(formData.get("household_income") || ""),
      investable_assets: String(formData.get("investable_assets") || ""),

      business_owner: formData.get("business_owner") === "on",
      retiring_soon: formData.get("retiring_soon") === "on",
      charitable_giving: formData.get("charitable_giving") === "on",
      current_advisor: formData.get("current_advisor") === "on",
      current_cpa: formData.get("current_cpa") === "on",
      upcoming_sale: formData.get("upcoming_sale") === "on",

      biggest_tax_concern: concernSummary,
      lead_score: leadScore,
      lead_grade: leadGrade,
      status: "new",
    };


    const attribution: Record<string,string> = {};
    for (const key of ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","gclid","fbclid","landing_page","referrer"]) {
      const value = body.attribution?.[key];
      if (typeof value === "string" && value.length <= 500) attribution[key] = key === "referrer" || key === "landing_page" ? value.split("?")[0].split("#")[0] : value;
    }
    Object.assign(fullLaunchPayload,{source:attribution.utm_source || null,medium:attribution.utm_medium || null,campaign:attribution.utm_campaign || null,landing_page:attribution.landing_page || null,referrer:attribution.referrer || null,attribution_json:attribution});
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return NextResponse.json({ok:false},{status:503});
    const db = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
    // Enable only after the reviewed SQL is installed and the proxy header is verified.
    if (process.env.ASSESSMENT_RATE_LIMIT_ENABLED === "true") {
      const secret = process.env.ASSESSMENT_RATE_LIMIT_SECRET;
      const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
      if (!secret || !ip) return NextResponse.json({ok:false},{status:503});
      const hash = (value:string) => createHmac("sha256",secret).update(value).digest("hex");
      for (const [bucket,seconds,limit] of [
        ["ip:"+hash(ip),3600,5],
        ["email:"+hash(String(formData.get("email")).toLowerCase()),86400,3]
      ] as const) {
        const result = await db.rpc("consume_assessment_limit",{p_bucket:bucket,p_seconds:seconds,p_limit:limit});
        if(result.error || typeof result.data !== "boolean") return NextResponse.json({ok:false},{status:503});
        if(!result.data) return NextResponse.json({ok:false,error:"Too many submissions. Please try again later."},{status:429,headers:{"Retry-After":String(seconds)}});
      }
    }
    const {error} = await db.from("tax_leads").insert(fullLaunchPayload);
    if (error) { console.error("Assessment insert failed",error.code); return NextResponse.json({ok:false},{status:500}); }
    const payload: AssessmentEmailPayload = {
      firstName: String(formData.get("first_name") || ""),
      lastName: String(formData.get("last_name") || ""),
      email: String(formData.get("email") || ""),
      phone: String(formData.get("phone") || ""),
      householdIncome: String(formData.get("household_income") || ""),
      investableAssets: String(formData.get("investable_assets") || ""),
      retirementAssets: String(formData.get("retirement_assets") || ""),
      planningGoal: String(formData.get("planning_goal") || ""),
      desiredService: String(formData.get("desired_service") || ""),
      urgency: String(formData.get("urgency") || ""),
      referralSource: String(formData.get("referral_source") || ""),
      leadScore,
      leadGrade,
      qualificationProfile: qualificationAnswers.profile,
      qualificationIncome: qualificationAnswers.income,
      qualificationAssets: qualificationAnswers.assets,
      qualificationConcern: qualificationAnswers.concern,
      qualificationTeam: qualificationAnswers.team,
      selectedTopics: getCheckedTopics(formData),
      concernSummary,
      calendlyLink: "https://calendly.com/wade-unitytaxplanning/30min",
    };
    const prospectEmail = clean(payload.email);
    const fullName = getFullName(payload);

    const emailJobs: Promise<unknown>[] = [];

    if (prospectEmail) {
      emailJobs.push(
        sendResendEmail({
          to: prospectEmail,
          subject: "Your Tax Opportunity Scan was received",
          html: buildProspectHtml(payload),
          text: buildProspectText(payload),
        }),
      );
    }

    emailJobs.push(
      sendResendEmail({
        to: internalAlertEmail,
        subject: `New Unity Tax Assessment: ${fullName}`,
        html: buildInternalHtml(payload),
        text: buildInternalText(payload),
      }),
    );


    const results = await Promise.allSettled(emailJobs);
    if(results.some(r=>r.status==="rejected")) console.error("Assessment notification failed");
    return NextResponse.json({ok:true});
  } catch { return NextResponse.json({ok:false},{status:400}); }
}
