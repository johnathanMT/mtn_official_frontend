import type { Metadata } from "next";
import CopyEmail from "@/components/ui/CopyEmail";
import PremiumFooter from "@/components/layout/PremiumFooter";
import { CONTACT_EMAIL, INSTAGRAM, SOCIAL_LINKS } from "@/config/navigation";

export const metadata: Metadata = {
  title: "Contact",
  description: "Correspondence for Myo Thant Naing.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact | Myo Thant Naing",
    description: "Correspondence for Myo Thant Naing.",
    url: "/contact",
  },
};

/**
 * Deliberately no form. A form needs an endpoint, and an endpoint needs rate
 * limiting, spam filtering and input sanitising; an address needs none of
 * those and reaches the same inbox. When a form does land, it gets all three.
 */
const ELSEWHERE = [
  ...SOCIAL_LINKS,
  { label: "Instagram", href: INSTAGRAM.href },
] as const;

export default function ContactPage() {
  return (
    <>
      <main
        id="main"
        className="bg-secondary-950 relative isolate flex min-h-svh flex-col justify-end overflow-hidden"
      >
        {/* Light falling from the upper right, as on the chapter heroes. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_85%_-10%,rgb(46_109_135/0.45),transparent_60%)]"
        />

        <div className="container-premium animate-fade-up pt-40 pb-20 lg:pt-48 lg:pb-28">
          <div className="flex items-center gap-4">
            <span aria-hidden="true" className="bg-accent h-px w-8 sm:w-10" />
            <span className="text-primary/70 text-[0.62rem] font-semibold tracking-[0.3em] uppercase sm:text-xs">
              Correspondence
            </span>
          </div>

          <h1 className="text-primary font-display mt-6 text-[clamp(3rem,10vw,7.5rem)] leading-[0.9] font-medium tracking-[-0.035em]">
            Write to <span className="italic">me</span>
          </h1>

          <div className="mt-16 lg:mt-24">
            <CopyEmail email={CONTACT_EMAIL} />
          </div>

          <div className="border-primary/15 mt-20 grid gap-10 border-t pt-10 sm:grid-cols-[12rem_1fr] lg:mt-28">
            <p className="text-primary/45 text-[0.62rem] font-semibold tracking-[0.3em] uppercase">
              Elsewhere
            </p>
            <ul className="flex flex-wrap gap-x-10 gap-y-4">
              {ELSEWHERE.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group text-primary/80 hover:text-primary font-display inline-flex items-baseline gap-2 text-xl transition-colors duration-300 sm:text-2xl"
                  >
                    {link.label}
                    <span
                      aria-hidden="true"
                      className="text-accent-300 text-sm transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-1 group-hover:-translate-y-1"
                    >
                      ↗
                    </span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>

      <PremiumFooter />
    </>
  );
}
