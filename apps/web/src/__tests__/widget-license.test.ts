import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  loadPlusStatus: vi.fn(),
  findUnique: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock("@sbgg/db", () => ({ prisma: { widgetLicense: { findUnique: mocks.findUnique, upsert: mocks.upsert } } }));
vi.mock("@sbgg/core", async (importOriginal) => ({ ...(await importOriginal<typeof import("@sbgg/core")>()), env: () => ({ APP_URL: "https://superbowl.gg" }) }));
vi.mock("@/lib/session", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/plus/membership", () => ({ loadPlusStatus: mocks.loadPlusStatus, getPlusStatus: mocks.loadPlusStatus }));

import { accentForeground, buildEmbedSnippet, buildEmbedUrl, embedLicenseScript, licensedHost, normalizeLicenseDomain } from "@/lib/embed";
import { getEmbedLicense, parseLicenseInput } from "@/lib/widget-license";
import { PUT } from "@/app/api/widgets/license/route";

/** Runs the in-frame script against a fake parent page; returns whether branding was dropped. */
function licensedIn(domains: string[], frame: { parent?: string; ancestor?: string; top?: boolean; own?: string }) {
  const attributes: Record<string, string> = {};
  const window = { top: {}, self: {} };
  if (frame.top) window.top = window.self;
  runInNewContext(embedLicenseScript(domains), {
    window,
    URL,
    location: { hostname: frame.own ?? "superbowl.gg", ancestorOrigins: frame.ancestor ? [frame.ancestor] : undefined },
    document: { referrer: frame.parent ?? "", documentElement: { setAttribute: (name: string, value: string) => { attributes[name] = value; } } },
  });
  return "data-embed-licensed" in attributes;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSession.mockResolvedValue({ user: { id: "u1" } });
  mocks.loadPlusStatus.mockResolvedValue({ active: true });
  mocks.upsert.mockImplementation(async (args: { create: { key: string; domains: string[]; accent: string | null } }) => ({ key: args.create.key, domains: args.create.domains, accent: args.create.accent }));
});

describe("license domains", () => {
  it("normalizes what members type", () => {
    expect(normalizeLicenseDomain("https://www.Example.com/blog?x=1")).toBe("example.com");
    expect(normalizeLicenseDomain("*.news.example.org")).toBe("news.example.org");
    expect(normalizeLicenseDomain("example.co.uk:8080")).toBe("example.co.uk");
    expect(normalizeLicenseDomain("bücher.de")).toBe("xn--bcher-kva.de");
  });

  it("refuses hosts that are not one site", () => {
    for (const value of ["", "localhost", "com", "co.uk", "com.br", "192.168.0.1", "superbowl.gg", "embed.superbowl.gg", "exa mple.com", "-bad.com"]) {
      expect(normalizeLicenseDomain(value), value).toBeNull();
    }
  });

  it("covers subdomains but not look-alikes", () => {
    const domains = ["example.com"];
    expect(licensedHost("example.com", domains)).toBe(true);
    expect(licensedHost("blog.example.com", domains)).toBe(true);
    expect(licensedHost("badexample.com", domains)).toBe(false);
    expect(licensedHost("example.com.evil.net", domains)).toBe(false);
  });

  it("parses the settings form", () => {
    expect(parseLicenseInput({ domains: ["Example.com", "", "www.example.com", "fan.net"], accent: "#FF6600" })).toEqual({ ok: true, domains: ["example.com", "fan.net"], accent: "#ff6600" });
    expect(parseLicenseInput({ domains: ["a.com", "b.com", "c.com", "d.com"], accent: null })).toEqual({ ok: false, invalid: "d.com" });
    expect(parseLicenseInput({ domains: ["localhost"], accent: null })).toEqual({ ok: false, invalid: "localhost" });
    expect(parseLicenseInput({ domains: ["a.com"], accent: "red" })).toEqual({ ok: false, invalid: "red" });
  });
});

describe("in-frame branding check", () => {
  const domains = ["example.com", "fan.net"];
  it("drops branding only inside a licensed parent", () => {
    expect(licensedIn(domains, { ancestor: "https://www.example.com" })).toBe(true);
    expect(licensedIn(domains, { parent: "https://blog.fan.net/post/1" })).toBe(true);
    expect(licensedIn(domains, { ancestor: "https://other.org" })).toBe(false);
    expect(licensedIn(domains, { parent: "https://notexample.com/" })).toBe(false);
  });

  it("keeps branding without a known parent or when opened directly", () => {
    expect(licensedIn(domains, {})).toBe(false);
    expect(licensedIn(domains, { ancestor: "null" })).toBe(false);
    expect(licensedIn(domains, { ancestor: "https://example.com", top: true })).toBe(false);
  });

  it("allows the superbowl.gg preview and escapes the domain list", () => {
    expect(licensedIn(domains, { ancestor: "https://superbowl.gg" })).toBe(true);
    expect(embedLicenseScript(["</script><script>alert(1)</script>"])).not.toContain("</script>");
  });
});

describe("licensed snippets", () => {
  it("carry the key and drop the attribution line", () => {
    expect(buildEmbedUrl({ widget: "standings", theme: "dark", licenseKey: "abcdefghijklmnop" })).toBe("https://superbowl.gg/embed/standings?theme=dark&key=abcdefghijklmnop");
    const licensed = buildEmbedSnippet({ widget: "standings", theme: "light", licenseKey: "abcdefghijklmnop" });
    expect(licensed.html).not.toContain("Powered by");
    expect(licensed.html).toContain("key=abcdefghijklmnop");
    expect(buildEmbedSnippet({ widget: "standings", theme: "light" }).html).toContain("Powered by");
  });

  it("picks readable text on the member's color", () => {
    expect(accentForeground("#3676ce")).toBe("#ffffff");
    expect(accentForeground("#ffd36a")).toBe("#131520");
  });
});

describe("license lookup", () => {
  it("applies only to valid keys of active members with a domain", async () => {
    expect(await getEmbedLicense("short")).toBeNull();
    expect(mocks.findUnique).not.toHaveBeenCalled();
    mocks.findUnique.mockResolvedValueOnce({ userId: "u1", domains: ["example.com"], accent: "#FF6600" });
    expect(await getEmbedLicense("abcdefghijklmnop")).toEqual({ domains: ["example.com"], accent: "#ff6600" });
    mocks.findUnique.mockResolvedValueOnce({ userId: "u2", domains: ["example.com"], accent: null });
    mocks.loadPlusStatus.mockResolvedValueOnce({ active: false });
    expect(await getEmbedLicense("abcdefghijklmnoq")).toBeNull();
    mocks.findUnique.mockResolvedValueOnce({ userId: "u3", domains: [], accent: null });
    expect(await getEmbedLicense("abcdefghijklmnor")).toBeNull();
  });
});

describe("PUT /api/widgets/license", () => {
  const put = (body: unknown, origin: string | null = "https://superbowl.gg") =>
    PUT(new Request("https://superbowl.gg/api/widgets/license", { method: "PUT", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(body) }));

  it("guards origin, sign-in, input and membership", async () => {
    expect((await put({ domains: ["a.com"], accent: null }, null)).status).toBe(403);
    mocks.getSession.mockResolvedValueOnce(null);
    expect((await put({ domains: ["a.com"], accent: null })).status).toBe(401);
    expect((await put({ domains: "a.com", accent: null })).status).toBe(400);
    mocks.loadPlusStatus.mockResolvedValueOnce({ active: false });
    expect((await put({ domains: ["a.com"], accent: null })).status).toBe(402);
    const invalid = await put({ domains: ["localhost"], accent: null });
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).code).toBe("INVALID_DOMAIN");
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it("creates the license with a fresh key and normalized domains", async () => {
    const response = await put({ domains: ["https://www.Example.com/", "fan.net", ""], accent: "#00AA55" });
    expect(response.status).toBe(200);
    const { license } = await response.json();
    expect(license).toMatchObject({ domains: ["example.com", "fan.net"], accent: "#00aa55" });
    expect(license.key).toMatch(/^[A-Za-z0-9_-]{16}$/);
    expect(mocks.upsert.mock.calls[0]![0]).toMatchObject({ where: { userId: "u1" }, update: { domains: ["example.com", "fan.net"], accent: "#00aa55" } });
  });
});
