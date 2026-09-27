"use client";

/**
 * The address, set large, with a quiet "Copy" beside it. Many visitors have
 * no mail client wired to mailto: (webmail, work laptops) — for them a
 * mailto link silently does nothing, and copying is the real path.
 */

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy } from "lucide-react";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(id);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
    } catch {
      /* Clipboard blocked (insecure context, permissions) — the mailto link
         beside this button still works, so fail silently. */
    }
  };

  return (
    <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-end sm:gap-10">
      <a
        href={`mailto:${email}`}
        className="group text-primary font-display relative text-[clamp(1.6rem,6vw,4.25rem)] leading-none tracking-[-0.02em] break-all sm:break-normal"
      >
        {email}
        <span
          aria-hidden="true"
          className="bg-primary/35 group-hover:bg-accent-300 absolute -bottom-2 left-0 h-px w-full origin-left transition-colors duration-500 sm:-bottom-3"
        />
      </a>

      <button
        type="button"
        onClick={copy}
        className="text-primary/70 hover:text-primary ring-primary/25 hover:ring-primary/60 inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-[0.66rem] font-semibold tracking-[0.24em] uppercase ring-1 transition-[color,box-shadow] duration-300"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={copied ? "done" : "idle"}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="inline-flex items-center gap-2"
          >
            {copied ? (
              <Check aria-hidden="true" className="size-3.5" strokeWidth={1.8} />
            ) : (
              <Copy aria-hidden="true" className="size-3.5" strokeWidth={1.6} />
            )}
            {copied ? "Copied" : "Copy"}
          </motion.span>
        </AnimatePresence>
        <span role="status" className="sr-only">
          {copied ? "Email address copied" : ""}
        </span>
      </button>
    </div>
  );
}
