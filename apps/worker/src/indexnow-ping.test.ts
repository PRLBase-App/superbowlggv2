import { describe, expect, it } from "vitest";
import { withLocaleEditions } from "./indexnow-ping";

describe("withLocaleEditions", () => {
  it("adds es/pt/fr/de editions for translated routes", () => {
    const urls = withLocaleEditions(["https://superbowl.gg/nfl/teams/dallas-cowboys", "https://superbowl.gg/"]);
    expect(urls).toContain("https://superbowl.gg/de/nfl/teams/dallas-cowboys");
    expect(urls).toContain("https://superbowl.gg/pt/nfl/teams/dallas-cowboys");
    expect(urls).toContain("https://superbowl.gg/fr");
    expect(urls).toHaveLength(10);
  });

  it("leaves English-only pages alone", () => {
    expect(withLocaleEditions(["https://superbowl.gg/blog/some-post", "https://superbowl.gg/predict"])).toEqual(["https://superbowl.gg/blog/some-post", "https://superbowl.gg/predict"]);
  });

  it("covers scenario pages and the eliminated tracker", () => {
    const urls = withLocaleEditions(["https://superbowl.gg/nfl/playoffs/scenarios/detroit-lions", "https://superbowl.gg/nfl/playoffs/eliminated"]);
    expect(urls).toContain("https://superbowl.gg/es/nfl/playoffs/scenarios/detroit-lions");
    expect(urls).toContain("https://superbowl.gg/de/nfl/playoffs/eliminated");
  });
});
