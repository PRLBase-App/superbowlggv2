import { describe, expect, it } from "vitest";
import { isAutomatedBrowser } from "@/components/analytics-loader";

const chrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36";

describe("analytics bot filter", () => {
  it("keeps real browsers", () => {
    expect(isAutomatedBrowser({ userAgent: chrome, webdriver: false, languages: ["en-US"] })).toBe(false);
    expect(isAutomatedBrowser({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 19_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.1 Mobile/15E148 Safari/604.1", webdriver: false, languages: ["es-MX", "es"] })).toBe(false);
  });

  it("drops automation and JS-rendering crawlers", () => {
    expect(isAutomatedBrowser({ userAgent: chrome, webdriver: true, languages: ["en-US"] })).toBe(true);
    expect(isAutomatedBrowser({ userAgent: chrome.replace("Chrome/", "HeadlessChrome/"), webdriver: false, languages: ["en-US"] })).toBe(true);
    expect(isAutomatedBrowser({ userAgent: `${chrome} (compatible; Epochal-Search/1.0; +https://crawler.epochal.com)`, webdriver: false, languages: ["en-US"] })).toBe(true);
    expect(isAutomatedBrowser({ userAgent: "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)", webdriver: false, languages: ["en-US"] })).toBe(true);
    expect(isAutomatedBrowser({ userAgent: chrome, webdriver: false, languages: [] })).toBe(true);
  });
});
