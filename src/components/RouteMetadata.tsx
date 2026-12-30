import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const SITE = "https://codewire.tools";
const HOME_METADATA = {
  path: "/",
  title: "Codewire — NEC Field Calculators for Electricians",
  description:
    "Seven NEC calculators in one fast, offline app for electricians: voltage drop, conduit fill, conduit bending, box fill, wire ampacity, grounding and bonding, and breaker sizing. Instant pass/fail to the National Electrical Code.",
};

type RouteMetadataEntry = typeof HOME_METADATA;

let metadataByPath: Map<string, RouteMetadataEntry> | undefined;

async function loadRouteMetadata() {
  if (!metadataByPath) {
    const { default: routeMetadata } = await import(
      "../content/routeMetadata.json"
    );
    metadataByPath = new Map(
      [HOME_METADATA, ...routeMetadata].map((metadata) => [
        metadata.path,
        metadata,
      ]),
    );
  }

  return metadataByPath;
}

function setMetaContent(selector: string, content: string) {
  const element = document.querySelector<HTMLMetaElement>(selector);
  if (element) element.content = content;
}

export function RouteMetadata() {
  const { pathname } = useLocation();

  useEffect(() => {
    let active = true;

    async function synchronizeMetadata() {
      const metadata =
        pathname === HOME_METADATA.path
          ? HOME_METADATA
          : (await loadRouteMetadata()).get(pathname);
      if (!active) return;

      const robots = document.querySelector<HTMLMetaElement>(
        'meta[name="robots"]',
      );
      const isJobRoute = /^\/jobs\/[^/]+(?:\/report)?$/.test(pathname);
      if (!metadata && !isJobRoute) {
        document.title = "Page not found — Codewire";
        if (robots) robots.content = "noindex, nofollow";
        return;
      }
      if (robots) {
        robots.content = isJobRoute ? "noindex, nofollow" : "index, follow";
      }
      if (!metadata) return;

      const canonicalUrl = `${SITE}${metadata.path}`;
      document.title = metadata.title;
      setMetaContent('meta[name="description"]', metadata.description);
      setMetaContent('meta[property="og:title"]', metadata.title);
      setMetaContent('meta[property="og:description"]', metadata.description);
      setMetaContent('meta[property="og:url"]', canonicalUrl);
      setMetaContent('meta[name="twitter:title"]', metadata.title);
      setMetaContent('meta[name="twitter:description"]', metadata.description);

      const canonical = document.querySelector<HTMLLinkElement>(
        'link[rel="canonical"]',
      );
      if (canonical) canonical.href = canonicalUrl;
    }

    void synchronizeMetadata();

    return () => {
      active = false;
    };
  }, [pathname]);

  return null;
}
