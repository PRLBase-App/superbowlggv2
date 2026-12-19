import { describe, expect, it } from "vitest";
import { LOCALES } from "@/i18n/config";
import { MESSAGES } from "@/i18n/messages";

const COMING = { en: "Coming in December", de: "Kommt im Dezember", es: "Llega en diciembre", fr: "Arrive en décembre", pt: "Chega em dezembro" } as const;

describe("SBGG+ feature copy matches actual entitlements", () => {
  it("states real pool caps and does not promise unavailable early access", () => {
    for (const locale of LOCALES) {
      const messages = MESSAGES[locale];
      expect(messages["plus.f.bracketBody"], locale).toContain("500");
      expect(messages["plus.compare.poolsPlus"], locale).toContain("50");
      expect(messages["plus.compare.poolsPlus"], locale).toContain("500");
      expect(messages["plus.f.badge"], locale).not.toMatch(/early access|früher|acceso anticipado|accès anticipé|acesso antecipado/i);
      expect(messages["plus.f.badgeBody"], locale).not.toMatch(/before everyone|vor allen|antes que nadie|avant-première|antes de todo/i);
    }
  });

  it("keeps unimplemented saved scenarios clearly marked as coming", () => {
    for (const locale of LOCALES) {
      expect(MESSAGES[locale]["plus.compare.predictorPlus"], locale).toContain(COMING[locale]);
    }
  });
});
