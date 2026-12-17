import type { Metadata } from "next";
import { defaultSharingImage } from "@/lib/metadata";

const title = "Tax Preparation, Planning & Bookkeeping Pricing | Unity Tax & Accounting";
const description =
  "Request a tax preparation quote, compare tax planning fees, or explore proposed pricing for monthly bookkeeping and business memberships.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/pricing" },
  openGraph: {
    title,
    description,
    url: "/pricing",
    siteName: "Unity Tax & Accounting",
    type: "website",
    images: [defaultSharingImage],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [defaultSharingImage],
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
