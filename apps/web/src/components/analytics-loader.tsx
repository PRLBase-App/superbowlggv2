"use client";

import { useEffect, useState } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";

/** Automation and crawlers that execute JavaScript; they must not count as visitors. */
const AUTOMATION = /HeadlessChrome|Headless|PhantomJS|Lighthouse|Chrome-Lighthouse|Puppeteer|Playwright|Selenium|bot\b|bot\/|crawler|spider|slurp|facebookexternalhit|meta-webindexer|Epochal|ExaSearch|Keenable/i;

export function isAutomatedBrowser(nav: Pick<Navigator, "userAgent" | "webdriver"> & { languages?: readonly string[] }): boolean {
  if (nav.webdriver) return true;
  if (AUTOMATION.test(nav.userAgent)) return true;
  // Real browsers always report at least one preferred language.
  if (Array.isArray(nav.languages) && nav.languages.length === 0) return true;
  return false;
}

/** Loads Google Analytics only for real browsers (keeps Playwright/headless runs and JS-rendering bots out of GA4). */
export function AnalyticsLoader({ gaId }: { gaId: string }) {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    // Defer one tick so the decision never blocks rendering.
    const timer = window.setTimeout(() => setEnabled(!isAutomatedBrowser(navigator)), 0);
    return () => window.clearTimeout(timer);
  }, []);
  return enabled ? <GoogleAnalytics gaId={gaId} /> : null;
}
