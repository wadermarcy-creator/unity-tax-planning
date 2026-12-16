import type { Metadata } from "next";
import { defaultSharingImage } from "@/lib/metadata";
import PublicAnalytics from "@/components/PublicAnalytics";
import "./globals.css";
import ToastProvider from "@/components/ui/ToastProvider";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.unitytaxplanning.com"),
  title: { default: "Proactive Tax Planning & Tax Preparation | Unity Tax Planning", template: "%s | Unity Tax Planning" },
  description: "Year-round tax planning and annual tax preparation for business owners, high-income families and retirees. Explore proactive tax advisory memberships.",
  openGraph: {
    images: [defaultSharingImage],
    title: "Unity Tax Planning",
    description: "Year-round tax planning and annual tax preparation for business owners, high-income families and retirees. Explore proactive tax advisory memberships.",
    url: "https://www.unitytaxplanning.com",
    siteName: "Unity Tax Planning",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Unity Tax Planning",
    description: "Year-round tax planning and annual tax preparation for business owners, high-income families and retirees. Explore proactive tax advisory memberships.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <PublicAnalytics />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
