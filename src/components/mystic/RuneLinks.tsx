/**
 * WAYSTONES — every way to reach you, engraved as a rune.
 *
 * Each stone surfaces from the dark as it scrolls into view (Materialize).
 * Hover or keyboard focus "discovers" it: the rune ignites in jade and its
 * name — Gebo, the gift; Laguz, the current — rises out of the stone.
 * The label is always legible; only the lore is hidden.
 *
 * Links come from SOCIAL_LINKS, which lists only the profiles actually filled
 * in (see PROFILE_URLS in navigation.ts). A Server Component: the only JS is
 * the shared Materialize entrance.
 */

import Rune from "@/components/mystic/Rune";
import Materialize from "@/components/mystic/Materialize";
import {
  CONTACT_EMAIL,
  EMAIL_RUNE,
  SOCIAL_LINKS,
  type SocialLink,
} from "@/config/navigation";

type Stone = Pick<SocialLink, "label" | "href" | "rune" | "runeName"> & {
  /** The trail it leaves — the path of the URL, or the address itself. */
  inscription: string;
  external: boolean;
};

function inscriptionOf(href: string) {
  const path = new URL(href).pathname.replace(/\/+$/, "");
  return path || new URL(href).hostname;
}

export default function RuneLinks({
  includeEmail = false,
}: {
  includeEmail?: boolean;
}) {
  const stones: Stone[] = [
    ...(includeEmail
      ? [
          {
            label: "Letter",
            href: `mailto:${CONTACT_EMAIL}`,
            inscription: CONTACT_EMAIL,
            external: false,
            ...EMAIL_RUNE,
          },
        ]
      : []),
    ...SOCIAL_LINKS.map((s) => ({
      ...s,
      inscription: inscriptionOf(s.href),
      external: true,
    })),
  ];

  if (stones.length === 0) return null;

  return (
    /* auto-fit: however many profiles are filled in, the stones share the
       row between them — no empty sockets left where a link is missing. */
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] gap-px overflow-hidden rounded-sm bg-[#e8dcc2]/10">
      {stones.map((stone, i) => (
        <li key={stone.label} className="bg-void">
          <Materialize delay={0.15 + i * 0.18} className="h-full">
            <a
              href={stone.href}
              {...(stone.external
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              className="group relative flex h-full min-h-44 flex-col justify-between gap-8 p-7 transition-colors duration-700 hover:bg-[#0c1013] focus-visible:bg-[#0c1013] focus-visible:outline-offset-[-4px]"
            >
              <span className="flex items-start justify-between">
                <Rune
                  name={stone.rune}
                  className="text-parchment/35 group-hover:text-jade group-focus-visible:text-jade h-12 w-7 transition-[color,filter] duration-700 group-hover:drop-shadow-[0_0_8px_rgb(95_212_176/0.8)] group-focus-visible:drop-shadow-[0_0_8px_rgb(95_212_176/0.8)]"
                />
                <span
                  aria-hidden="true"
                  className="font-epic text-parchment/25 text-[0.6rem] tracking-[0.3em]"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
              </span>

              <span className="block">
                <span className="font-epic text-parchment group-hover:text-glow-ember block text-lg tracking-[0.22em] uppercase transition-[text-shadow] duration-700">
                  {stone.label}
                </span>
                {/* The lore: hidden in the stone until discovered. */}
                <span className="font-script text-jade-glow/0 group-hover:text-jade-glow/90 group-focus-visible:text-jade-glow/90 mt-1 block translate-y-1 text-base italic blur-[3px] transition-[color,transform,filter] duration-700 group-hover:translate-y-0 group-hover:blur-0 group-focus-visible:translate-y-0 group-focus-visible:blur-0">
                  {stone.runeName}
                </span>
                <span className="text-parchment/40 mt-3 block truncate font-mono text-[0.7rem]">
                  {stone.inscription}
                </span>
              </span>

              {stone.external ? (
                <span className="sr-only"> (opens in a new tab)</span>
              ) : null}
            </a>
          </Materialize>
        </li>
      ))}
    </ul>
  );
}
