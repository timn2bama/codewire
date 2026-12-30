import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Download, X } from "lucide-react";
import {
  isIosHomeScreenCandidate,
  isStandaloneDisplay,
  persistInstallPromptDismissed,
  readInstallPromptDismissed,
  shouldSuppressInstallPrompt,
  type NavigatorStandalone,
} from "../lib/installPrompt";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function standaloneNow(): boolean {
  if (typeof window === "undefined") return false;
  const media = window.matchMedia("(display-mode: standalone)");
  const nav = window.navigator as NavigatorStandalone;
  return isStandaloneDisplay(media, nav.standalone);
}

function iosTipNow(): boolean {
  if (typeof window === "undefined") return false;
  if (readInstallPromptDismissed(window.localStorage) || standaloneNow()) {
    return false;
  }
  const nav = window.navigator as NavigatorStandalone;
  return isIosHomeScreenCandidate(
    nav.userAgent,
    nav.platform,
    nav.maxTouchPoints,
    standaloneNow(),
  );
}

/**
 * Non-blocking install tip. Fixed to the viewport so it never shifts layout,
 * and hidden on calculator routes so the sticky result stays usable.
 */
export function InstallPrompt() {
  const { pathname } = useLocation();
  const [dismissed, setDismissed] = useState(() =>
    typeof window === "undefined"
      ? true
      : readInstallPromptDismissed(window.localStorage),
  );
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [iosTip, setIosTip] = useState(iosTipNow);

  useEffect(() => {
    if (dismissed || standaloneNow() || iosTip) return;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, [dismissed, iosTip]);

  const dismiss = () => {
    persistInstallPromptDismissed(window.localStorage);
    setDismissed(true);
    setDeferred(null);
    setIosTip(false);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    persistInstallPromptDismissed(window.localStorage);
    setDismissed(true);
    setDeferred(null);
  };

  if (
    dismissed ||
    standaloneNow() ||
    shouldSuppressInstallPrompt(pathname) ||
    (!deferred && !iosTip)
  ) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))]"
      data-testid="install-prompt"
    >
      <div className="pointer-events-auto flex w-full max-w-2xl items-start gap-2 rounded-xl border border-slate-700 bg-slate-900/95 px-3 py-2 shadow-lg backdrop-blur">
        <Download size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1 text-sm text-slate-200">
          {deferred ? (
            <>
              <p className="font-medium text-slate-100">
                Install for offline field use
              </p>
              <button
                type="button"
                onClick={() => {
                  void install();
                }}
                className="mt-1 min-h-6 rounded-lg bg-brand-dark px-3 py-1.5 text-sm font-semibold text-white"
              >
                Install app
              </button>
            </>
          ) : (
            <p>Tap Share → Add to Home Screen for offline field use</p>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="min-h-6 min-w-6 rounded-lg p-1.5 text-slate-300 active:bg-slate-800"
          aria-label="Dismiss install tip"
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );
}
