"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Mail,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  UserRound,
} from "lucide-react";

const CALENDLY_URL = "https://calendly.com/wade-unitytaxplanning/30min";

const opportunityAreas = [
  "Tax return review",
  "Retirement tax strategy",
  "Investment tax efficiency",
  "Business or entity planning",
  "Charitable planning",
  "Estate coordination",
];

const nextSteps = [
  ["Assessment received", "Your responses have been submitted securely.", "complete"],
  ["Opportunity review started", "Your assessment is being reviewed for planning signals.", "complete"],
  ["Advisor review", "An advisor will validate which opportunities may apply.", "current"],
  ["Strategy conversation", "If there is a fit, schedule a Tax Opportunity Review to discuss next steps.", "upcoming"],
];

type Resource = {
  title: string;
  description: string;
  href: string;
  eyebrow: string;
};

const resources: Resource[] = [
  {
    title: "Tax Planning Checklist",
    description:
      "Use the prep list below to gather tax returns, account statements, and planning documents.",
    href: "#preparation-checklist",
    eyebrow: "On this page",
  },
  {
    title: "Sample Tax Plans",
    description:
      "Explore sample tax planning scenarios and opportunity examples.",
    href: "/example-plans",
    eyebrow: "View examples",
  },
  {
    title: "How It Works",
    description: "See the process from assessment to strategy review.",
    href: "/how-it-works",
    eyebrow: "Learn process",
  },
];

function StatusIcon({ status }: { status: string }) {
  if (status === "complete") {
    return <CheckCircle2 className="h-5 w-5 text-emerald-300" />;
  }

  if (status === "current") {
    return <Sparkles className="h-5 w-5 text-[#d6bc87]" />;
  }

  return <CalendarDays className="h-5 w-5 text-slate-500" />;
}

function ResourceCard({ resource }: { resource: Resource }) {
  const cardContent = (
    <>
      <div className="flex items-center justify-between gap-3">
        <ArrowRight className="h-5 w-5 shrink-0 text-[#d6bc87]" />
        <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-[0.65rem] font-black uppercase tracking-[0.16em] text-slate-400">
          {resource.eyebrow}
        </span>
      </div>

      <p className="mt-4 font-black text-white">{resource.title}</p>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        {resource.description}
      </p>
    </>
  );

  return (
      <Link
        href={resource.href}
        className="block cursor-pointer rounded-2xl border border-slate-800 bg-slate-900 p-5 transition hover:border-[#d6bc87] hover:bg-[#203b55] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#d6bc87]"
      >
        {cardContent}
      </Link>
  );
}

function CalendlyButton({ className = "" }: { className?: string }) {
  return (
    <a
      href="#schedule-review"
      className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 py-4 text-sm font-black text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-500 ${className}`}
    >
      Schedule Your Review <CalendarDays className="h-4 w-4" />
    </a>
  );
}

export default function TaxOpportunityScanThankYouPage() {
  const [rating, setRating] = useState<number | null>(null);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("unity-assessment-rating");
      if (raw !== null && /^\d+$/.test(raw)) {
        const value = Number(raw);
        if (value >= 0 && value <= 135) setRating(value);
      }
    } catch { /* Confirmation remains available without storage. */ }
  }, []);
  const score = rating === null ? null : Math.round(rating / 135 * 100);
  const label = rating === null ? "Advisor review pending" : rating >= 90 ? "Very high planning potential" : rating >= 65 ? "High planning potential" : rating >= 40 ? "Moderate planning potential" : "Early planning review";
  return (
    <main className="min-h-screen bg-[#10243b] px-6 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <section className="rounded-[2rem] border border-slate-800 bg-slate-950/80 p-8 shadow-2xl shadow-black/30">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.24em] text-[#d6bc87]">
                Assessment Complete
              </p>

              <h1 className="mt-4 max-w-4xl font-serif text-4xl font-normal tracking-tight text-white md:text-6xl">
                Your Tax Opportunity Scan has been received.
              </h1>

              <p className="mt-5 max-w-3xl text-lg leading-8 text-slate-300">
                Based on your responses, there may be several areas worth
                reviewing for proactive tax planning. An advisor will validate
                the information before making any recommendations.
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <CalendlyButton className="w-full sm:w-auto" />

                <Link
                  href="/how-it-works"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-5 py-4 text-sm font-black text-slate-200 transition hover:border-blue-500/60 hover:text-white sm:w-auto"
                >
                  See How It Works <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="rounded-[2rem] border border-emerald-500/30 bg-emerald-500/10 p-6 lg:min-w-[300px]">
              <div className="flex items-center gap-3">
                <Target className="h-7 w-7 text-emerald-300" />
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-emerald-300">
                    Preliminary Score
                  </p>
                  <p className="text-4xl font-black text-white">{score === null ? "Pending" : `${score}/100`}</p>
                </div>
              </div>

              <div className="mt-6 h-4 overflow-hidden rounded-full border border-slate-800 bg-slate-950">
                <div className="h-full rounded-full bg-[#d6bc87]" style={{ width: `${score ?? 0}%` }} />
              </div>

              <p className="mt-4 text-sm font-bold leading-6 text-emerald-100/80">
                {label}. This preliminary questionnaire rating is not a measure or guarantee of tax savings. An advisor will review your responses.
              </p>
            </div>
          </div>
        </section>

        <section id="schedule-review" aria-labelledby="schedule-heading" className="mt-8 scroll-mt-6 rounded-[2rem] border border-[#d6bc87]/30 bg-[#162d46] p-4 sm:p-6">
          <p className="text-sm font-bold uppercase tracking-[0.22em] text-[#d6bc87]">Book the next step</p>
          <h2 id="schedule-heading" className="mt-2 font-serif text-3xl text-white">Schedule your Tax Opportunity Review.</h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300">Choose a convenient time for a 30-minute conversation about your assessment and potential tax planning opportunities.</p>
          <div className="mt-5 overflow-hidden rounded-xl bg-white">
            <iframe
              title="Schedule a Tax Opportunity Review with Unity Tax Planning"
              src={CALENDLY_URL + "?embed_type=Inline&hide_gdpr_banner=0&primary_color=10243b"}
              className="block h-[1050px] w-full border-0 sm:h-[850px] lg:h-[740px]"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>
          <p className="mt-4 text-sm text-slate-300">Calendar not displaying? <a href={CALENDLY_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#d6bc87] underline underline-offset-4">Open Calendly in a new tab.</a></p>
        </section>

        <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-[2rem] border border-slate-800 bg-slate-950/70 p-6">
            <div className="flex items-center gap-3">
              <Sparkles className="h-6 w-6 text-violet-300" />
              <div>
                <p className="text-sm font-black uppercase tracking-[0.2em] text-violet-300">
                  Opportunity Preview
                </p>
                <h2 className="mt-1 text-3xl font-black text-white">
                  Areas we may review
                </h2>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {opportunityAreas.map((area) => (
                <div
                  key={area}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-5"
                >
                  <div className="flex gap-3">
                    <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-emerald-300" />
                    <div>
                      <p className="font-black text-white">{area}</p>
                      <p className="mt-2 text-sm leading-6 text-slate-400">
                        Your advisor will determine whether this area is
                        relevant after reviewing your details.
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-[2rem] border border-slate-800 bg-slate-950/70 p-6">
            <div className="flex items-center gap-3">
              <ClipboardCheck className="h-6 w-6 text-blue-300" />
              <div>
                <p className="text-sm font-black uppercase tracking-[0.2em] text-blue-300">
                  Next Steps
                </p>
                <h2 className="mt-1 text-3xl font-black text-white">
                  What happens now
                </h2>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {nextSteps.map(([title, description, status]) => (
                <div
                  key={title}
                  className="rounded-2xl border border-slate-800 bg-slate-900 p-5"
                >
                  <div className="flex gap-3">
                    <StatusIcon status={status} />
                    <div>
                      <p className="font-black text-white">{title}</p>
                      <p className="mt-2 text-sm leading-6 text-slate-400">
                        {description}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-2xl border border-violet-500/20 bg-violet-500/10 p-5">
              <p className="font-black text-white">Estimated response</p>
              <p className="mt-2 text-sm leading-6 text-violet-100/80">
                We typically review new assessments within one business day.
              </p>
            </div>
          </section>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-[2rem] border border-slate-800 bg-slate-950/70 p-6">
            <div className="flex items-center gap-3">
              <UserRound className="h-6 w-6 text-emerald-300" />
              <div>
                <p className="text-sm font-black uppercase tracking-[0.2em] text-emerald-300">
                  Advisor Review
                </p>
                <h2 className="mt-1 text-3xl font-black text-white">
                  Reviewed by Unity
                </h2>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900 p-6">
              <div className="flex items-start gap-4">
                <Image src="/wade-marcy-crpc.jpg" alt="Wade Marcy" width={80} height={80} className="h-20 w-20 shrink-0 rounded-2xl border border-[#d6bc87]/40 object-cover object-top" />

                <div>
                  <p className="text-xl font-black text-white">Wade Marcy</p>
                  <p className="mt-1 text-sm font-bold text-slate-400">
                    Founder · Unity Tax Planning
                  </p>
                  <p className="mt-4 text-sm leading-7 text-slate-300">
                    Your assessment will be reviewed to identify whether a
                    proactive planning conversation may be valuable.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3">
              <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <ShieldCheck className="h-5 w-5 text-emerald-300" />
                <p className="text-sm font-bold text-slate-300">
                  No tax advice is provided until your situation is reviewed.
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900 p-4">
                <Mail className="h-5 w-5 text-blue-300" />
                <p className="text-sm font-bold text-slate-300">
                  Watch your inbox for the next step.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-[2rem] border border-slate-800 bg-slate-950/70 p-6">
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 text-yellow-300" />
              <div>
                <p className="text-sm font-black uppercase tracking-[0.2em] text-yellow-300">
                  While You Wait
                </p>
                <h2 className="mt-1 text-3xl font-black text-white">
                  Helpful resources
                </h2>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {resources.map((resource) => (
                <ResourceCard key={resource.title} resource={resource} />
              ))}
            </div>

            <div id="preparation-checklist" className="mt-6 scroll-mt-8 rounded-2xl border border-slate-800 bg-slate-900 p-5">
              <div className="flex gap-3">
                <Star className="mt-1 h-5 w-5 text-violet-300" />
                <div>
                  <p className="font-black text-white">
                    Want to prepare for your review?
                  </p>
                  <p className="mt-2 text-sm leading-6 text-slate-400">
                    Gather your most recent tax return, investment account
                    statements, retirement account statements, business or rental
                    details, and estate documents if applicable.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>

        <section className="mt-8 rounded-[2rem] border border-blue-500/20 bg-blue-500/10 p-6">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-black uppercase tracking-[0.2em] text-blue-300">
                Ready for the next step?
              </p>
              <h2 className="mt-2 text-3xl font-black text-white">
                Your assessment is now in advisor review.
              </h2>
              <p className="mt-3 max-w-3xl text-sm leading-7 text-blue-100/80">
                We will review your responses and determine whether a planning
                conversation may be appropriate.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <CalendlyButton className="w-full sm:w-auto" />

              <Link
                href="/"
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-700 bg-slate-950 px-5 py-4 text-sm font-black text-slate-200 transition hover:border-blue-500/60 hover:text-white sm:w-auto"
              >
                Return Home <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
