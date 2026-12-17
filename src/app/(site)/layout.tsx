import { Advisor } from "@/components/advisor/advisor";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { PreviewNotice } from "@/components/site/preview-notice";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#content" className="sr-only z-50 bg-navy px-5 py-3 text-ivory focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <PreviewNotice />
      <SiteHeader />
      <main id="content" tabIndex={-1} className="outline-none">{children}</main>
      <SiteFooter />
      <Advisor />
    </>
  );
}
