import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";

const PREVIEW_WIDTH = 1440;
const PREVIEW_HEIGHT = 1304;
const PREVIEW_ALT =
  "Sample Codewire PDF job report for a kitchen remodel: voltage drop 6.58% (7.90 V), conduit fill 13.1%, box fill 15.75 in³, ampacity 35 A, and a 30° offset.";

/**
 * Clickable sample of the Pro PDF job report. The lightbox is keyboard
 * dismissible and uses no inline scripts, so it stays inside the strict CSP.
 */
export function JobReportPreview() {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const opener = openerRef.current;

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      opener?.focus();
    };
  }, [open]);

  return (
    <section className="mt-6" aria-labelledby={titleId}>
      <h2
        id={titleId}
        className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400"
      >
        Sample PDF job report
      </h2>
      <p className="mb-3 text-sm text-slate-300">
        This is the sheet Pro prints for an inspector or a customer: job
        details plus each saved calculation, marked NEC 2023.
      </p>
      <button
        ref={openerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="block w-full overflow-hidden rounded-2xl border border-slate-800 bg-white text-left"
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <picture>
          <source
            srcSet="/marketing/job-report-preview.webp"
            type="image/webp"
          />
          <img
            src="/marketing/job-report-preview.png"
            width={PREVIEW_WIDTH}
            height={PREVIEW_HEIGHT}
            alt={PREVIEW_ALT}
            loading="lazy"
            decoding="async"
            className="h-auto w-full"
          />
        </picture>
        <span className="block bg-slate-900 px-4 py-2 text-center text-sm font-semibold text-brand">
          View sample report
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"
          role="presentation"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${titleId}-dialog`}
            className="relative max-h-[90vh] w-full max-w-3xl overflow-auto rounded-2xl bg-white p-3 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2
                id={`${titleId}-dialog`}
                className="text-base font-semibold text-slate-900"
              >
                Sample PDF job report
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-slate-600 active:bg-slate-100"
                aria-label="Close sample report"
              >
                <X size={20} />
              </button>
            </div>
            <picture>
              <source
                srcSet="/marketing/job-report-preview.webp"
                type="image/webp"
              />
              <img
                src="/marketing/job-report-preview.png"
                width={PREVIEW_WIDTH}
                height={PREVIEW_HEIGHT}
                alt={PREVIEW_ALT}
                className="h-auto w-full"
              />
            </picture>
          </div>
        </div>
      )}
    </section>
  );
}
