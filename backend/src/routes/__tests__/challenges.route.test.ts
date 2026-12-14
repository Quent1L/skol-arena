/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, mock, beforeEach } from "bun:test";
import { Hono } from "hono";

const service = {
  getSummary: mock(async (): Promise<any> => ({ enabled: true })),
  getAvailability: mock(async (): Promise<any> => ({ players: [], challengers: [] })),
  getEligibility: mock(async (): Promise<any> => ({ blockers: [], terms: [], defaultStake: 40 })),
  list: mock(async (): Promise<any> => ({ data: [], hasMore: false })),
  create: mock(async (): Promise<any> => ({ id: "c1" })),
  getDetail: mock(async (): Promise<any> => ({ id: "c1" })),
  accept: mock(async (): Promise<any> => ({ id: "c1" })),
  decline: mock(async (): Promise<any> => ({ id: "c1" })),
  withdraw: mock(async (): Promise<any> => ({ id: "c1" })),
  acceptOnBehalf: mock(async (): Promise<any> => ({ id: "c1" })),
  adminCancel: mock(async (): Promise<any> => ({ id: "c1" })),
};
mock.module("../../services/challenge.service", () => ({ challengeService: service }));
mock.module("../../middleware/auth", () => ({
  requireAuth: async (c: any, next: () => Promise<void>) => {
    if (!c.req.header("x-user")) return c.json({ error: "Unauthorized" }, 401);
    c.set("appUserId", "me");
    await next();
  },
}));

const { default: challenges } = await import("../challenges.route");
const { errorHandler } = await import("../../middleware/error");

const app = new Hono();
app.onError(errorHandler);
app.route("/", challenges as never);

const authed = { "x-user": "1", "content-type": "application/json" };
const T = "11111111-1111-4111-8111-111111111111";
const C = "22222222-2222-4222-8222-222222222222";
const P = "33333333-3333-4333-8333-333333333333";
const post = (path: string, body?: unknown) =>
  app.request(path, { method: "POST", headers: authed, body: body ? JSON.stringify(body) : undefined });

beforeEach(() => Object.values(service).forEach((fn) => fn.mockClear()));

describe("challenge routes", () => {
  it("are closed to anonymous callers", async () => {
    expect((await app.request(`/tournaments/${T}/challenges/summary`)).status).toBe(401);
    expect((await app.request(`/tournaments/${T}/challenges/availability`)).status).toBe(401);
    expect((await app.request(`/challenges/${C}/accept`, { method: "POST" })).status).toBe(401);
  });

  it("refuses an id that is not a uuid before reaching the service", async () => {
    expect((await post("/challenges/not-a-uuid/accept")).status).toBe(400);
    expect(service.accept).not.toHaveBeenCalled();
  });

  it("asks the service for the season's availability with the caller", async () => {
    const res = await app.request(`/tournaments/${T}/challenges/availability`, { headers: authed });
    expect(res.status).toBe(200);
    expect(service.getAvailability).toHaveBeenCalledWith(T, "me");
  });

  it("splits the opponents of an eligibility check", async () => {
    const res = await app.request(
      `/tournaments/${T}/challenges/eligibility?opponents=${C},${P}&partner=${P}&challenger=${C}`,
      {
        headers: authed,
      },
    );
    expect(res.status).toBe(200);
    expect(service.getEligibility).toHaveBeenCalledWith(T, "me", [C, P], P, C);
  });

  it("sends a valid challenge and answers 201, and rejects an invalid one", async () => {
    const input = { opponentIds: [C], format: "bo3", stake: 40 };
    const res = await post(`/tournaments/${T}/challenges`, input);
    expect(res.status).toBe(201);
    expect(service.create).toHaveBeenCalledWith(T, "me", expect.objectContaining(input));

    expect((await post(`/tournaments/${T}/challenges`, { ...input, format: "bo7" })).status).toBe(400);
    expect(service.create).toHaveBeenCalledTimes(1);
  });

  it("lists a section with its paging", async () => {
    await app.request(`/tournaments/${T}/challenges?section=finished&limit=5&offset=10`, { headers: authed });
    expect(service.list).toHaveBeenCalledWith(
      T,
      "me",
      expect.objectContaining({ section: "finished", limit: 5, offset: 10 }),
    );
  });

  it("hands every write to the service with the caller", async () => {
    await post(`/challenges/${C}/accept`);
    await post(`/challenges/${C}/decline`);
    await post(`/challenges/${C}/withdraw`);
    await post(`/challenges/${C}/cancel`);
    await post(`/challenges/${C}/participants/${P}/accept`);
    expect(service.accept).toHaveBeenCalledWith(C, "me");
    expect(service.decline).toHaveBeenCalledWith(C, "me");
    expect(service.withdraw).toHaveBeenCalledWith(C, "me");
    expect(service.adminCancel).toHaveBeenCalledWith(C, "me");
    expect(service.acceptOnBehalf).toHaveBeenCalledWith(C, "me", P);
  });
});
