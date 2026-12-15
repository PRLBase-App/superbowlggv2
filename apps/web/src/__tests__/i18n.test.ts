import { describe, expect, it } from "vitest";
import { isLocalizedPath, languageAlternates, localizePath, splitLocalePath } from "@/i18n/config";
import { MESSAGES, type MessageKey } from "@/i18n/messages";
import { format } from "@/i18n/format";
import { makeI18n, ordinalFor } from "@/i18n/translate";

const placeholders = (value: string) => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe("i18n routing", () => {
  it("splits a locale prefix only at a path boundary", () => {
    expect(splitLocalePath("/es/nfl/standings")).toEqual({ locale: "es", path: "/nfl/standings", prefixed: true });
    expect(splitLocalePath("/de")).toEqual({ locale: "de", path: "/", prefixed: true });
    expect(splitLocalePath("/espn")).toEqual({ locale: "en", path: "/espn", prefixed: false });
    expect(splitLocalePath("/nfl/standings")).toEqual({ locale: "en", path: "/nfl/standings", prefixed: false });
  });

  it("only translated routes get a language version", () => {
    expect(isLocalizedPath("/nfl/standings")).toBe(true);
    expect(isLocalizedPath("/nfl/teams/dallas-cowboys")).toBe(true);
    expect(isLocalizedPath("/nfl/playoffs/scenarios/dallas-cowboys")).toBe(true);
    expect(isLocalizedPath("/nfl/teams/dallas-cowboys/roster")).toBe(true);
    expect(isLocalizedPath("/nfl/teams/dallas-cowboys/schedule")).toBe(true);
    expect(isLocalizedPath("/nfl/week/7")).toBe(true);
    expect(isLocalizedPath("/nfl/week/7/predictions")).toBe(false);
    expect(isLocalizedPath("/")).toBe(true);
    expect(isLocalizedPath("/games")).toBe(true);
    expect(isLocalizedPath("/games/clx9abc123")).toBe(true);
    expect(isLocalizedPath("/nfl/players/patrick-mahomes")).toBe(true);
    expect(isLocalizedPath("/nfl/odds")).toBe(true);
    expect(isLocalizedPath("/nfl/odds-calculator")).toBe(false);
    expect(isLocalizedPath("/nfl/players")).toBe(true);
    expect(isLocalizedPath("/super-bowl")).toBe(true);
    expect(isLocalizedPath("/super-bowl/squares")).toBe(true);
    expect(isLocalizedPath("/super-bowl/odds")).toBe(true);
    expect(isLocalizedPath("/super-bowl/prop-bets")).toBe(false);
    expect(isLocalizedPath("/blog/some-post")).toBe(false);
    expect(isLocalizedPath("/nfl/schedule?type=pre&week=2")).toBe(true);
  });

  it("localizes hrefs, keeps query and hash, leaves untranslated and external links alone", () => {
    expect(localizePath("/nfl/standings", "es")).toBe("/es/nfl/standings");
    expect(localizePath("/nfl/standings#afc", "fr")).toBe("/fr/nfl/standings#afc");
    expect(localizePath("/nfl/schedule?type=reg&week=3", "de")).toBe("/de/nfl/schedule?type=reg&week=3");
    expect(localizePath("/nfl/standings", "en")).toBe("/nfl/standings");
    expect(localizePath("/blog/post", "pt")).toBe("/blog/post");
    expect(localizePath("https://example.com/nfl/standings", "es")).toBe("https://example.com/nfl/standings");
    expect(localizePath("//cdn.example.com/x", "es")).toBe("//cdn.example.com/x");
    expect(localizePath("/es/nfl/standings", "de")).toBe("/es/nfl/standings");
  });

  it("builds hreflang alternates with x-default pointing at English", () => {
    expect(languageAlternates("/nfl/standings", "https://superbowl.gg")).toEqual({
      en: "https://superbowl.gg/nfl/standings",
      es: "https://superbowl.gg/es/nfl/standings",
      pt: "https://superbowl.gg/pt/nfl/standings",
      fr: "https://superbowl.gg/fr/nfl/standings",
      de: "https://superbowl.gg/de/nfl/standings",
      "x-default": "https://superbowl.gg/nfl/standings",
    });
  });
});

describe("i18n dictionaries", () => {
  const keys = Object.keys(MESSAGES.en) as MessageKey[];

  // Title suffixes may drop the team name when the first half of the title already has it.
  const MAY_DROP = new Set<string>(["scenarios.metaAliveSuffix"]);

  it("every language keeps the English placeholders and has no empty strings", () => {
    const problems: string[] = [];
    for (const [locale, dict] of Object.entries(MESSAGES)) {
      for (const key of keys) {
        const value = dict[key];
        const source = placeholders(MESSAGES.en[key]);
        const own = placeholders(value ?? "");
        if (!value?.trim() && MESSAGES.en[key].trim()) problems.push(`${locale}:${key} empty`);
        else if (own.some((name) => !source.includes(name))) problems.push(`${locale}:${key} unknown placeholder in ${own.join()}`);
        else if (!MAY_DROP.has(key) && own.join() !== source.join()) problems.push(`${locale}:${key} ${own.join()} ≠ ${source.join()}`);
      }
      const extra = Object.keys(dict).filter((key) => !(key in MESSAGES.en));
      if (extra.length) problems.push(`${locale}: unknown keys ${extra.join(", ")}`);
    }
    expect(problems).toEqual([]);
  });

  it("formats placeholders and leaves unknown ones visible", () => {
    expect(format("{team} are {record}", { team: "Cowboys", record: "5-7" })).toBe("Cowboys are 5-7");
    expect(format("{team} {missing}", { team: "Bills" })).toBe("Bills {missing}");
  });

  it("formats ordinals, week badges and statuses per language", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22].map((n) => ordinalFor("en", n))).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd"]);
    expect(ordinalFor("de", 3)).toBe("3.");
    expect(ordinalFor("fr", 1)).toBe("1er");
    const es = makeI18n("es");
    expect(es.status("FINAL")).toBe(MESSAGES.es["common.final"]);
    expect(es.weekBadge("REGULAR", 14)).toBe(format(MESSAGES.es["common.weekShort"], { week: 14 }));
    expect(es.href("/nfl/teams/dallas-cowboys")).toBe("/es/nfl/teams/dallas-cowboys");
  });
});
