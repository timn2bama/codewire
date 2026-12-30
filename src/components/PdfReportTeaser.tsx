import { Link } from "react-router-dom";
import { FileDown, Lock } from "lucide-react";
import { useSubscription } from "../lib/subscription";

/**
 * Subtle export hint beside a completed calculation. Free and signed-out
 * users go to the Pro page; Pro users go to Saved Jobs to print the report.
 */
export function PdfReportTeaser() {
  const { isPro } = useSubscription();

  if (isPro) {
    return (
      <Link
        to="/jobs"
        className="mt-2 flex min-h-6 items-center justify-center gap-1.5 text-xs font-medium text-slate-300 active:text-slate-100"
      >
        <FileDown size={14} aria-hidden />
        Export PDF report
      </Link>
    );
  }

  return (
    <Link
      to="/upgrade"
      className="mt-2 flex min-h-6 items-center justify-center gap-1.5 text-xs font-medium text-slate-300 active:text-slate-100"
    >
      <Lock size={14} aria-hidden />
      Export PDF report (Pro)
    </Link>
  );
}
