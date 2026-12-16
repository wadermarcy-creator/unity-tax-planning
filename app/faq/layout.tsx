import type { Metadata } from "next";
import { defaultSharingImage } from "@/lib/metadata";

export const metadata: Metadata = {
  title: "Tax Planning and Accounting FAQs",

  description:
    "Read answers to common questions about tax planning, proposed business bookkeeping memberships, fees, client login and document requests.",

  alternates: {
    canonical: "/faq",
  },

  openGraph: {
    images: [defaultSharingImage],
    title: "Tax Planning and Accounting FAQs | Unity Tax Planning",
    description:
      "Learn how Unity coordinates tax planning, bookkeeping, financial statements and annual preparation within a written engagement.",
    url: "/faq",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "Tax Planning and Accounting FAQs | Unity Tax Planning",
    description:
      "Learn how Unity coordinates tax planning, bookkeeping, financial statements and annual preparation within a written engagement.",
  },
};

export default function FAQLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}