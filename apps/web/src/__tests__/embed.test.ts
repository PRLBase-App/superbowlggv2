import { describe, expect, it } from "vitest";
import {
  buildEmbedSnippet,
  buildEmbedUrl,
  parseEmbedConference,
  parseEmbedLimit,
  parseEmbedScoresMode,
  parseEmbedTheme,
} from "@/lib/embed";

describe("embeddable widget helpers", () => {
  it("parses theme, limit, conference and mode safely", () => {
    expect(parseEmbedTheme("dark")).toBe("dark");
    expect(parseEmbedTheme("light")).toBe("light");
    expect(parseEmbedTheme("unexpected")).toBe("light");

    expect(parseEmbedLimit("8", 6, 1, 12)).toBe(8);
    expect(parseEmbedLimit("99", 6, 1, 12)).toBe(12);
    expect(parseEmbedLimit("0", 6, 1, 12)).toBe(1);
    expect(parseEmbedLimit("abc", 6, 1, 12)).toBe(6);

    expect(parseEmbedConference("afc")).toBe("AFC");
    expect(parseEmbedConference("NFC")).toBe("NFC");
    expect(parseEmbedConference("xyz")).toBe("ALL");

    expect(parseEmbedScoresMode("live")).toBe("live");
    expect(parseEmbedScoresMode("other")).toBe("all");
  });

  it("builds valid embed URLs and HTML snippets with dofollow attribution", () => {
    const url = buildEmbedUrl({
      widget: "game",
      theme: "dark",
      gameId: "game_123",
    });
    expect(url).toBe("https://superbowl.gg/embed/game/game_123?theme=dark");

    const snippet = buildEmbedSnippet({
      widget: "live-scores",
      theme: "dark",
      limit: 6,
      mode: "live",
      height: 420,
    });
    expect(snippet.src).toBe("https://superbowl.gg/embed/live-scores?theme=dark&limit=6&mode=live");
    expect(snippet.attributionHref).toBe("https://superbowl.gg/nfl/scores");
    expect(snippet.html).toContain('<iframe src="https://superbowl.gg/embed/live-scores?theme=dark&amp;limit=6&amp;mode=live"');
    expect(snippet.html).toContain('href="https://superbowl.gg/nfl/scores"');
    expect(snippet.html).toContain('rel="noopener"');
  });

  it("allows iframe embedding on /embed routes while keeping X-Frame-Options DENY elsewhere", async () => {
    const { default: config } = await import(new URL("../../next.config.mjs", import.meta.url).href);
    const rules = await config.headers();
    const embedRules = rules.filter((r: { source: string }) => r.source.startsWith("/embed"));
    const mainRule = rules.find((r: { source: string }) => !r.source.startsWith("/embed"));

    expect(mainRule).toBeDefined();
    expect(mainRule.headers).toContainEqual({ key: "X-Frame-Options", value: "DENY" });

    expect(embedRules.length).toBeGreaterThanOrEqual(2);
    for (const rule of embedRules) {
      expect(rule.headers.some((h: { key: string }) => h.key === "X-Frame-Options")).toBe(false);
      expect(rule.headers).toContainEqual({ key: "Content-Security-Policy", value: "frame-ancestors *" });
    }
  });
});
