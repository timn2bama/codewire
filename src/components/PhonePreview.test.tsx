import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhonePreview } from "./PhonePreview";

describe("PhonePreview", () => {
  it("reserves space for the phone shots and lazy-loads the still", () => {
    const markup = renderToStaticMarkup(<PhonePreview />);

    expect(markup).toContain('width="390"');
    expect(markup).toContain('height="844"');
    expect(markup).toContain('width="480"');
    expect(markup).toContain('height="1038"');
    expect(markup).toContain('loading="lazy"');
    expect(markup).toContain('autoPlay=""');
    expect(markup).toContain('muted=""');
    expect(markup).toContain('playsInline=""');
    expect(markup).toContain("/marketing/voltage-drop.webm");
    expect(markup).toContain("/marketing/voltage-drop.mp4");
    expect(markup).toContain("/marketing/conduit-fill.avif");
    expect(markup).toContain("13.1 percent fill");
    expect(markup).toContain("6.58 percent drop");
  });
});