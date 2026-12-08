import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  loadPlusStatus: vi.fn(),
  userUpdate: vi.fn(),
  alertUpdateMany: vi.fn(),
  transaction: vi.fn(),
  alertUpsert: vi.fn(),
}));

vi.mock("@sbgg/db", () => ({
  prisma: {
    user: { update: mocks.userUpdate },
    alertProfile: { updateMany: mocks.alertUpdateMany, upsert: mocks.alertUpsert },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@sbgg/core", async (importOriginal) => ({ ...(await importOriginal<typeof import("@sbgg/core")>()), env: () => ({ APP_URL: "https://superbowl.gg" }) }));
vi.mock("@/lib/session", () => ({ getSession: mocks.getSession }));
vi.mock("@/lib/plus/membership", () => ({ loadPlusStatus: mocks.loadPlusStatus, getPlusStatus: mocks.loadPlusStatus }));

import { POST } from "@/app/api/settings/spoiler-free/route";
import { PATCH as patchAlerts } from "@/app/api/alerts/route";
import { REVEAL_RULE, SPOILER_BOOT_SCRIPT, SPOILER_ID } from "@/components/spoiler";
import { watchLabelKey } from "@/lib/spoiler";

const post = (body: unknown, origin: string | null = "https://superbowl.gg") =>
  POST(new Request("https://superbowl.gg/api/settings/spoiler-free", { method: "POST", headers: { "Content-Type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(body) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getSession.mockResolvedValue({ user: { id: "u1" } });
  mocks.loadPlusStatus.mockResolvedValue({ active: true });
  mocks.transaction.mockImplementation(async (operations: unknown[]) => Promise.all(operations));
  mocks.userUpdate.mockResolvedValue({});
  mocks.alertUpdateMany.mockResolvedValue({ count: 1 });
});

describe("POST /api/settings/spoiler-free", () => {
  it("rejects cross-site, signed-out and malformed requests", async () => {
    expect((await post({ on: true }, null)).status).toBe(403);
    expect((await post({ on: true }, "https://evil.example")).status).toBe(403);
    mocks.getSession.mockResolvedValueOnce(null);
    expect((await post({ on: true })).status).toBe(401);
    expect((await post({ on: "yes" })).status).toBe(400);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("needs SBGG+ to turn it on", async () => {
    mocks.loadPlusStatus.mockResolvedValueOnce({ active: false });
    const response = await post({ on: true });
    expect(response.status).toBe(402);
    expect((await response.json()).code).toBe("PLUS_REQUIRED");
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it("saves the account and Telegram alert setting together", async () => {
    const response = await post({ on: true });
    expect(await response.json()).toEqual({ ok: true, on: true });
    expect(mocks.userUpdate).toHaveBeenCalledWith({ where: { id: "u1" }, data: { spoilerFree: true } });
    expect(mocks.alertUpdateMany).toHaveBeenCalledWith({ where: { userId: "u1" }, data: { spoilerFree: true } });
  });

  it("always lets a lapsed member turn it off", async () => {
    mocks.loadPlusStatus.mockResolvedValue({ active: false });
    expect((await post({ on: false })).status).toBe(200);
    expect(mocks.loadPlusStatus).not.toHaveBeenCalled();
    expect(mocks.userUpdate).toHaveBeenCalledWith({ where: { id: "u1" }, data: { spoilerFree: false } });
  });
});

describe("PATCH /api/alerts spoilerFree", () => {
  const patch = (body: unknown) =>
    patchAlerts(new Request("https://superbowl.gg/api/alerts", { method: "PATCH", headers: { "Content-Type": "application/json", origin: "https://superbowl.gg" }, body: JSON.stringify(body) }));

  it("keeps the site setting in sync with the alerts checkbox", async () => {
    mocks.alertUpsert.mockResolvedValue({ chatId: null });
    expect((await patch({ spoilerFree: true })).status).toBe(200);
    expect(mocks.userUpdate).toHaveBeenCalledWith({ where: { id: "u1" }, data: { spoilerFree: true } });
  });

  it("leaves the site setting alone when the checkbox is not part of the change", async () => {
    mocks.alertUpsert.mockResolvedValue({ chatId: null });
    expect((await patch({ locale: "de" })).status).toBe(200);
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });
});

describe("spoiler helpers", () => {
  it("only accepts plain ids for reveal CSS", () => {
    expect(SPOILER_ID.test("cmsovqip500lmpk5vngrfnt7x")).toBe(true);
    expect(SPOILER_ID.test("scores-summary")).toBe(true);
    expect(SPOILER_ID.test('x"]{}body{display:none')).toBe(false);
    expect(REVEAL_RULE.split("ID").join("g1")).toContain('.spoiler[data-spoiler="g1"]::after{display:none}');
    expect(SPOILER_BOOT_SCRIPT).not.toContain("</script");
  });

  it("clamps rating labels to the five levels", () => {
    expect(watchLabelKey(0)).toBe("ui.spoiler.watch.1");
    expect(watchLabelKey(4.4)).toBe("ui.spoiler.watch.4");
    expect(watchLabelKey(9)).toBe("ui.spoiler.watch.5");
  });
});
