/* eslint-disable @next/next/no-html-link-for-pages -- A full navigation isolates the private and marketing documents. */
import { portalPublicConfig } from "@/lib/portal/config";
import Portal from "@/components/portal/Portal";

export const dynamic = "force-dynamic";
export default function PortalPage() {
  const config = portalPublicConfig();
  const enabled = Boolean(
    config &&
    config.url === process.env.PORTAL_SYNTHETIC_ORIGIN &&
    process.env.VERCEL_ENV !== "production",
  );
  return (
    <main className="unity-portal">
      <header className="portal-mast">
        <a href="/" aria-label="Unity Tax Planning home">
          UNITY <span>Tax Planning</span>
        </a>
        <small>Private client services</small>
      </header>
      {enabled ? (
        <Portal />
      ) : (
        <section className="portal-login">
          <p className="portal-eyebrow">Client access</p>
          <h1>Unity Client Portal</h1>
          <p>
            Portal access is being prepared. Please contact your Unity advisor
            for help with an existing engagement.
          </p>
          <a href="/">Return to Unity Tax Planning</a>
        </section>
      )}
    </main>
  );
}
