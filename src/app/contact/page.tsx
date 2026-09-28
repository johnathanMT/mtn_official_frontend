import type { Metadata } from "next";
import CopyEmail from "@/components/ui/CopyEmail";
import PremiumFooter from "@/components/layout/PremiumFooter";
import RuneLinks from "@/components/mystic/RuneLinks";
import { CONTACT_EMAIL, SOCIAL_LINKS } from "@/config/navigation";

export const metadata: Metadata = {
  title: "Contact",
  description: "Correspondence for Myo Thant Naing.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact | A Mastery Journey of Myo Thant",
    description: "Correspondence for Myo Thant Naing.",
    url: "/contact",
  },
};

/**
 * Deliberately no form. A form needs an endpoint, and an endpoint needs rate
 * limiting, spam filtering and input sanitising; an address needs none of
 * those and reaches the same inbox. When a form does land, it gets all three.
 */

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

          <h1 className="text-primary font-epic mt-6 text-[clamp(2.6rem,8.5vw,6.5rem)] leading-[0.95] font-normal tracking-[0.03em]">
            Write to{" "}
            <span className="font-script text-ember-glow text-glow-ember text-[1.15em] tracking-normal italic">
              me
            </span>
          </h1>

          <div className="mt-16 lg:mt-24">
            <CopyEmail email={CONTACT_EMAIL} />
          </div>

          {/* The waystones: profiles engraved as runes. Only the ones filled
              in under PROFILE_URLS (navigation.ts) appear. */}
          {SOCIAL_LINKS.length > 0 ? (
            <div className="mt-20 lg:mt-28">
              <p className="font-epic text-primary/45 mb-8 text-[0.62rem] tracking-[0.4em] uppercase">
                Waystones
              </p>
              <RuneLinks />
            </div>
          ) : null}
        </div>
      </main>

      <PremiumFooter />
    </>
  );
}
