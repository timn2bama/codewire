export const INSTALL_PROMPT_DISMISSED_KEY = "cw:install-prompt-dismissed";

export interface NavigatorStandalone extends Navigator {
  standalone?: boolean;
}

/** True when the app is already running as an installed PWA. */
export function isStandaloneDisplay(
  media: Pick<MediaQueryList, "matches"> | null,
  navigatorStandalone: boolean | undefined,
): boolean {
  return Boolean(media?.matches || navigatorStandalone);
}

/**
 * iOS Safari (including iPadOS desktop UA) outside standalone mode.
 * Chrome on iOS still uses the Safari share sheet for Add to Home Screen.
 */
export function isIosHomeScreenCandidate(
  userAgent: string,
  platform: string,
  maxTouchPoints: number,
  standalone: boolean,
): boolean {
  if (standalone) return false;
  const iPhoneOrIpad = /iPad|iPhone|iPod/.test(userAgent);
  const iPadOsDesktopUa = platform === "MacIntel" && maxTouchPoints > 1;
  return iPhoneOrIpad || iPadOsDesktopUa;
}

export function readInstallPromptDismissed(
  storage: Pick<Storage, "getItem"> | null,
): boolean {
  if (!storage) return false;
  try {
    return storage.getItem(INSTALL_PROMPT_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function persistInstallPromptDismissed(
  storage: Pick<Storage, "setItem"> | null,
): void {
  if (!storage) return;
  try {
    storage.setItem(INSTALL_PROMPT_DISMISSED_KEY, "1");
  } catch {
    // Private mode can throw; the prompt simply reappears next visit.
  }
}

/** Calculator and print-report routes keep the full viewport for the work. */
export function shouldSuppressInstallPrompt(pathname: string): boolean {
  if (pathname.endsWith("-calculator")) return true;
  return /^\/jobs\/[^/]+\/report$/.test(pathname);
}
