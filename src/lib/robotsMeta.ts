/**
 * Paths that belong to the signed-in / on-device app, not the public marketing
 * site. Crawlers are kept out with robots.txt Disallow plus a noindex meta tag.
 */
export function isAppInternalPath(pathname: string): boolean {
  if (pathname === "/account" || pathname === "/login" || pathname === "/jobs") {
    return true;
  }
  return /^\/jobs\/[^/]+(?:\/report)?$/.test(pathname);
}

/** robots meta content for a client-side route. */
export function robotsContentForPath(
  pathname: string,
  hasPublicMetadata: boolean,
): "noindex, nofollow" | "index, follow" {
  if (isAppInternalPath(pathname)) return "noindex, nofollow";
  if (!hasPublicMetadata && pathname !== "/") return "noindex, nofollow";
  return "index, follow";
}
