import type { Metadata } from "next";
import "./portal.css";
export const metadata: Metadata = {
  title: "Client Portal",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
