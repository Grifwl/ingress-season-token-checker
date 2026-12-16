import { describe, expect, it } from "vitest";
import { paceBreakdown, tokensForBounties } from "../src/engine/bounties";
import { assignmentEarned, assignmentRemaining, eventMaxTokens } from "../src/engine/events";
import { bountyPlan, daysToReach, forecast, tokenStep } from "../src/engine/forecast";
import { cmuStoreCents, paidDaysCost, unlockCmu } from "../src/engine/pricing";
import { normalizeState } from "../src/engine/state";
import { allSeries, currentSeries } from "../src/series";
import { argo } from "../src/series/argo";
import { cygnus } from "../src/series/cygnus";
import { enforceAssignmentOrder, isDetailed } from "../src/engine/events";
import { fmtSchedule } from "../src/ui/format";
import { setLang } from "../src/ui/i18n";

describe("series configs", () => {
  for (const series of allSeries) {
    it(`${series.id}: medals ascending and events well formed`, () => {
      const thresholds = series.medals.map((m) => m.tokens);
      expect([...thresholds].sort((a, b) => a - b)).toEqual(thresholds);
      const categories = new Set(series.categories.map((c) => c.id));
      const ids = new Set<string>();
      for (const e of series.events) {
        expect(ids.has(e.id), `duplicate id ${e.id}`).toBe(false);
        ids.add(e.id);
        expect(categories.has(e.category), `unknown category ${e.category}`).toBe(true);
        expect(e.startDate <= e.endDate).toBe(true);
        expect(e.startDate >= series.startDate && e.endDate <= series.endDate).toBe(true);
        if (e.kind === "campaign") {
          for (const a of e.assignments) {
            if (isDetailed(a)) expect(a.required).toBeLessThanOrEqual(a.bounties.length);
          }
        }
      }
    });
  }

  it("cygnus campaign totals match the announced maximums", () => {
    const max = (id: string) => eventMaxTokens(cygnus.events.find((e) => e.id === id)!);
    expect(max("global-battles")).toBe(8000);
    expect(max("noise-floor")).toBe(2000);
    expect(max("crystal-horizon")).toBe(2000);
  });

  it("argo events add up to the announced maximums", () => {
    const total = (category: string) =>
      argo.events.filter((e) => e.category === category).reduce((sum, e) => sum + eventMaxTokens(e), 0);
    expect(total("first-saturday")).toBe(4 * 2500);
    expect(total("shard-storm")).toBe(3 * 2500);
    expect(total("global-op")).toBe(2 * 7000);
    expect(total("dispatch")).toBe(7 * 1500);
  });
});

describe("daily bounties", () => {
  it("applies milestone bonuses", () => {
    const counts = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => tokensForBounties(cygnus.dailyBounties, n));
    expect(counts).toEqual([0, 10, 30, 40, 60, 70, 80, 90, 100]);
  });
});

describe("paceBreakdown", () => {
  const b = cygnus.dailyBounties;

  it("splits a pace between two neighbouring counts", () => {
    // 22 days of 4 (60) + 14 days of 3 (40) = 1,880 tokens.
    const p = paceBreakdown(b, 1880 / 36, 36);
    expect(p).toMatchObject({ lower: 3, upper: 4, upperDays: 22, lowerDays: 14 });
    expect(p.bounties).toBeCloseTo(3.611, 3);
  });

  it("never rounds days up to a count not reached", () => {
    // 1,870 cannot be split exactly: 21 days of 4, the rest of 3.
    expect(paceBreakdown(b, 1870 / 36, 36)).toMatchObject({ upperDays: 21, lowerDays: 15 });
  });

  it("handles exact counts, paid bounties and the maximum", () => {
    expect(paceBreakdown(b, 60, 10)).toMatchObject({ lower: 4, upperDays: 0, lowerDays: 10 });
    expect(paceBreakdown(b, 63, 10)).toMatchObject({ lower: 4, upper: 5, upperDays: 3, lowerDays: 7 });
    expect(paceBreakdown(b, 100, 10)).toMatchObject({ bounties: 8, upperDays: 10, lowerDays: 0 });
    expect(paceBreakdown(b, 0, 10)).toMatchObject({ lower: 0, upper: 1, upperDays: 0 });
  });
});

describe("tokenStep", () => {
  it("is 10 for Cygnus", () => {
    expect(tokenStep(cygnus)).toBe(10);
  });

  it("uses the greatest common divisor, not the smallest reward", () => {
    const config = { ...cygnus, dailyBounties: { ...noMilestones(), bountyTokens: [10, 25] }, events: [] };
    expect(tokenStep(config)).toBe(5);
  });
});

/**
 * Daily bounty config without milestones, for step tests.
 *
 * @returns A copy of Cygnus' daily bounties with no milestones.
 */
function noMilestones() {
  return { ...cygnus.dailyBounties, milestones: [] };
}

describe("assignments", () => {
  const nf = cygnus.events.find((e) => e.id === "noise-floor");
  if (nf?.kind !== "campaign") throw new Error("noise-floor must be a campaign");
  const [a1] = nf.assignments;

  it("grants the reward only once the required bounties are done", () => {
    expect(assignmentEarned(a1!, 2)).toEqual({ min: 60, max: 60 });
    expect(assignmentEarned(a1!, 3)).toEqual({ min: 170, max: 170 });
    expect(assignmentEarned(a1!, 4)).toEqual({ min: 200, max: 200 });
  });

  it("knows exactly which bounties are done when they are ordered", () => {
    const gd = cygnus.events.find((e) => e.id === "global-deploy");
    if (gd?.kind !== "campaign") throw new Error("global-deploy must be a campaign");
    const gold = gd.assignments[2]!;
    // Gold tier: 500 / 500 / 1,000 + 2,000. One bounty done can only be
    // the first one (3,300 Reso Points).
    expect(assignmentEarned(gold, 1)).toEqual({ min: 500, max: 500 });
    expect(assignmentRemaining(gold, 1, "minimum")).toEqual({ min: 3500, max: 3500 });
  });

  it("values Crystal Horizon stages by completed assignments, in order", () => {
    const ch = cygnus.events.find((e) => e.id === "crystal-horizon");
    if (ch?.kind !== "campaign") throw new Error("crystal-horizon must be a campaign");
    const [stage1, stage2] = ch.assignments;
    expect(assignmentEarned(stage1!, 3)).toEqual({ min: 750, max: 750 });
    expect(assignmentRemaining(stage1!, 3, "minimum")).toEqual({ min: 250, max: 250 });
    expect(assignmentEarned(stage2!, 2)).toEqual({ min: 500, max: 500 });
    // Stage 2 cannot be started until every assignment of Stage 1 is done.
    expect(enforceAssignmentOrder(ch.assignments, [3, 2])).toEqual([3, 0]);
    expect(enforceAssignmentOrder(ch.assignments, [4, 2])).toEqual([4, 2]);
  });

  it("distinguishes full and minimum plans", () => {
    expect(assignmentRemaining(a1!, 0, "full")).toEqual({ min: 200, max: 200 });
    expect(assignmentRemaining(a1!, 0, "minimum")).toEqual({ min: 170, max: 170 });
    expect(assignmentRemaining(a1!, 3, "minimum")).toEqual({ min: 0, max: 0 });
  });

  it("forfeits the missing bounties of a closed assignment", () => {
    // Leonids: stage 1 closed at 3 of 4 by starting stage 2, which is at
    // 4 of 4. The 4th bounty of stage 1 (150) is lost.
    const state = normalizeState(cygnus, {
      events: { leonids: { intent: "yes", assignments: [3, 4] } },
    });
    expect(state.events.leonids!.closedAssignments).toEqual([true, false]);
    const ev = forecast(cygnus, state, "2026-11-10").evaluations.find((e) => e.event.id === "leonids")!;
    expect(ev.earned).toEqual({ min: 1850, max: 1850 });
    expect(ev.potential).toEqual({ min: 0, max: 0 });
    expect(ev.forfeited).toEqual({ min: 150, max: 150 });
  });

  it("keeps the last assignment open unless marked closed", () => {
    const open = normalizeState(cygnus, { events: { leonids: { assignments: [4, 3] } } });
    const closed = normalizeState(cygnus, {
      events: { leonids: { assignments: [4, 3], closedAssignments: [false, true] } },
    });
    const evOf = (s: typeof open) =>
      forecast(cygnus, s, "2026-11-10").evaluations.find((e) => e.event.id === "leonids")!;
    expect(evOf(open).potential).toEqual({ min: 150, max: 150 });
    expect(evOf(closed).potential).toEqual({ min: 0, max: 0 });
    expect(evOf(closed).forfeited).toEqual({ min: 150, max: 150 });
  });

  it("ignores closed flags that cannot apply", () => {
    // Stage 1 at 4 of 4 has nothing left to lose; stage 2 not completed.
    const state = normalizeState(cygnus, {
      events: { leonids: { assignments: [4, 2], closedAssignments: [true, true] } },
    });
    expect(state.events.leonids!.closedAssignments).toEqual([false, false]);
  });

  it("reports the tokens a minimum plan leaves behind", () => {
    // Noise Floor with assignments 1-2 at 4/4: the minimum plan skips one
    // bounty in assignments 3 (90) and 4 (120).
    const state = normalizeState(cygnus, {
      events: { "noise-floor": { intent: "yes", plan: "minimum", assignments: [4, 4, 0, 0] } },
    });
    const ev = forecast(cygnus, state, "2026-10-14").evaluations.find((e) => e.event.id === "noise-floor")!;
    expect(ev.potential).toEqual({ min: 1190, max: 1190 });
    expect(ev.forfeited).toEqual({ min: 210, max: 210 });
  });
});

describe("bountyPlan", () => {
  const base = { todayInSeason: false, todayTokens: 0, dailyRelaxed: 40, dailyMax: 60 };
  const noPaid = { paidDays: 0, paidShortfall: 0, paidCost: null };

  it("needs no full days when relaxed is enough", () => {
    expect(bountyPlan({ ...base, target: 1000, base: 0, remainingDays: 25 })).toEqual({
      fullDays: 0,
      relaxedDays: 25,
      shortfall: 0,
      ...noPaid,
    });
  });

  it("counts full days needed to close the gap", () => {
    // Relaxed: 400; missing 100 -> 5 days of +20.
    expect(bountyPlan({ ...base, target: 500, base: 0, remainingDays: 10 })).toEqual({
      fullDays: 5,
      relaxedDays: 5,
      shortfall: 0,
      ...noPaid,
    });
  });

  it("reports the shortfall when even full days are not enough", () => {
    expect(bountyPlan({ ...base, target: 700, base: 0, remainingDays: 10 })).toEqual({
      fullDays: null,
      relaxedDays: 0,
      shortfall: 100,
      paidDays: null,
      paidShortfall: 100,
      paidCost: null,
    });
  });

  it("counts the paid days needed when free bounties fall short", () => {
    // 100 short with free bounties -> 3 days of +40 with paid ones.
    const plan = bountyPlan({ ...base, dailyPaid: 100, target: 700, base: 0, remainingDays: 10 });
    expect(plan.paidDays).toBe(3);
    // Even unlocking every day: 10 * 100 = 1,000 -> 500 short of 1,500.
    const short = bountyPlan({ ...base, dailyPaid: 100, target: 1500, base: 0, remainingDays: 10 });
    expect(short.paidDays).toBeNull();
    expect(short.paidShortfall).toBe(500);
  });
});

describe("pricing", () => {
  const pricing = cygnus.dailyBounties.unlockPricing!;

  it("picks the cheapest unlock packs", () => {
    expect(unlockCmu(pricing.packs, 1)).toBe(1500);
    expect(unlockCmu(pricing.packs, 2)).toBe(3000);
    expect(unlockCmu(pricing.packs, 3)).toBe(3500);
    // 7 + 7 + 7 + 3 + 1 days.
    expect(unlockCmu(pricing.packs, 25)).toBe(26000);
  });

  it("picks the cheapest CMU packages", () => {
    expect(cmuStoreCents(pricing.cmuStore, 1500)).toBe(209);
    // 7,000 x 3 + 2,500 x 2.
    expect(cmuStoreCents(pricing.cmuStore, 26000)).toBe(1915);
  });

  it("uses the CMU of one C.O.R.E. subscription per month at most", () => {
    // 10,000 free CMU + 16,000 from the store (7,000 x 2 + 2,500).
    expect(paidDaysCost(pricing, 25, 1)).toMatchObject({ cmu: 26000, eurCents: 1915, coreSubscriptions: 1, coreCents: 999, eurCentsWithCore: 1207 });
    // Over three months, three subscriptions cover the 26,000 CMU.
    expect(paidDaysCost(pricing, 25, 3)).toMatchObject({ coreSubscriptions: 3, coreCents: 2997, eurCentsWithCore: 0 });
    // Never more subscriptions than needed.
    expect(paidDaysCost(pricing, 1, 3)).toMatchObject({ cmu: 1500, coreSubscriptions: 1, eurCentsWithCore: 0 });
  });
});

describe("daysToReach", () => {
  const base = { target: 1000, current: 800, remainingDays: 10, todayInSeason: true, todayTokens: 0 };

  it("counts today while its bounties still add tokens", () => {
    // 200 missing: today + 4 more days at 40, today + 3 more days at 60.
    expect(daysToReach({ ...base, rate: 40 })).toBe(5);
    expect(daysToReach({ ...base, rate: 60 })).toBe(4);
  });

  it("skips today once its bounties are done", () => {
    expect(daysToReach({ ...base, rate: 40, todayTokens: 40 })).toBe(5);
    // Today's last bounty still adds 20 tokens at the maximum rate.
    expect(daysToReach({ ...base, rate: 60, todayTokens: 40 })).toBe(4);
  });

  it("returns null when the season ends first", () => {
    expect(daysToReach({ ...base, rate: 40, remainingDays: 3 })).toBeNull();
    expect(daysToReach({ ...base, rate: 60, remainingDays: 3 })).toBe(4);
  });
});

describe("forecast", () => {
  it("isolates bounty tokens and projects the pace", () => {
    const state = normalizeState(cygnus, {
      currentTokens: 3000,
      bountiesToday: 0,
      events: {
        // Global Battles: assignment 1 done, 2 bounties of assignment 2 done.
        "global-battles": { intent: "yes", assignments: [3, 2, 0] },
        "fs-oct": { completed: true },
      },
    });
    const f = forecast(cygnus, state, "2026-10-11");
    expect(f.elapsedDays).toBe(10);
    // 3000 - 2500 (FS) - 2000 (GB) is negative -> warning, clamped to 0.
    expect(f.warnings).toHaveLength(1);
    expect(f.pastBountyTokens).toEqual({ min: 0, max: 0 });
  });

  it("rounds the projection down to whole token steps", () => {
    // 1,880 bounty tokens over 36 days = 52.2 a day; 56 more days (today
    // included) add 2,924.4, rounded down to 2,920. The remaining global
    // and Dispatch events are committed by default (8,000 + 2,000), and so
    // are the November and December Second Sundays (40 + 40).
    const state = normalizeState(cygnus, {
      currentTokens: 1880,
      bountiesToday: 0,
      events: { "global-battles": { intent: "no" }, "noise-floor": { intent: "no" }, "leonids": { intent: "no" } },
    });
    const f = forecast(cygnus, state, "2026-11-06");
    expect(f.committedRemaining).toEqual({ min: 10080, max: 10080 });
    expect(f.projection).toEqual({ min: 14880, max: 14880 });
  });

  it("plans the in-person events needed before the season starts", () => {
    // Skipping both global campaigns: Gold needs in-person events.
    const state = normalizeState(cygnus, {
      events: { "global-battles": { intent: "no" }, "global-deploy": { intent: "no" } },
    });
    const f = forecast(cygnus, state, "2026-09-25");
    const gold = f.tiers.at(-1)!;
    // 3 bounties: 92 * 40 + 6,000 remote = 9,680 -> 14,320 missing -> 6 events.
    // 4 bounties: 92 * 60 + 6,000 remote = 11,520 -> 12,480 missing -> 5 events.
    // 8 bounties: 92 * 100 + 6,000 remote = 15,200 -> 8,800 missing -> 4 events.
    const total = (p: (typeof gold.inPerson)[number]) => p.needed?.reduce((s, n) => s + n.count, 0);
    expect(gold.inPerson.map(total)).toEqual([6, 5, 4]);
    expect(gold.bountyPlan.pessimistic.fullDays).toBeNull();
  });

  it("groups in-person events that grant the same tokens", () => {
    // Every Argo First Saturday and Shard Storm grants 2,500 tokens, so the
    // events needed are any of them, not a fixed mix of categories. The
    // January First Saturday is ruled out: 6 of them are left.
    const state = normalizeState(argo, { events: { "fs-jan": { intent: "no" } } });
    const f = forecast(argo, state, "2026-12-16");
    const wings = f.tiers.at(-1)!;
    expect(wings.inPerson.find((p) => p.bountiesPerDay === 4)!.needed).toEqual([
      {
        tokens: 2500,
        count: 4,
        available: 6,
        categories: [
          { category: "first-saturday", count: 3 },
          { category: "shard-storm", count: 3 },
        ],
      },
    ]);
  });

  it("explains a total above the free maximum with paid bounties", () => {
    // Up to 25 October: 25 * 60 = 1,500 from free bounties + 12,500 from
    // events = 14,000. 1,000 more need 25 days of paid bounties (+40).
    const state = normalizeState(cygnus, {
      currentTokens: 15000,
      events: {
        "fs-oct": { completed: true },
        "global-battles": { assignments: [3, 3, 3] },
        "noise-floor": { assignments: [4, 4, 4, 4] },
      },
    });
    const f = forecast(cygnus, state, "2026-10-26");
    expect(f.warnings).toEqual([
      { code: "paid-bounties", days: 25, cost: { days: 25, cmu: 26000, eurCents: 1915, coreSubscriptions: 1, coreCents: 999, eurCentsWithCore: 1207 } },
    ]);
    expect(f.pastBountyTokens).toEqual({ min: 2500, max: 2500 });

    // Above 100 tokens a day nothing explains it.
    state.currentTokens = 15100;
    expect(forecast(cygnus, state, "2026-10-26").warnings[0]!.code).toBe("unexplained-tokens");
  });

  it("computes the daily average", () => {
    const state = normalizeState(cygnus, {
      currentTokens: 2900,
      bountiesToday: 0,
      events: { "fs-oct": { completed: true } },
    });
    const f = forecast(cygnus, state, "2026-10-11");
    expect(f.pastBountyTokens).toEqual({ min: 400, max: 400 });
    expect(f.averagePerDay).toEqual({ min: 40, max: 40 });
  });

  it("counts attended events as committed until their tokens arrive", () => {
    const state = normalizeState(cygnus, {
      currentTokens: 400,
      events: {
        // Attended the October FS (stated intent ignored); tokens not granted yet.
        "fs-oct": { intent: "no", attended: true },
        "ss-oct-17": { attended: true },
      },
    });
    const f = forecast(cygnus, state, "2026-10-11");
    const fs = f.evaluations.find((e) => e.event.id === "fs-oct")!;
    expect(fs.earned).toEqual({ min: 0, max: 0 });
    expect(fs.committed).toEqual({ min: 2500, max: 2500 });
    expect(fs.forfeited).toEqual({ min: 0, max: 0 });
    // Not part of the current total: all 400 tokens came from bounties.
    expect(f.pastBountyTokens).toEqual({ min: 400, max: 400 });
    expect(f.undecided.some((e) => e.event.id === "fs-oct")).toBe(false);
    // Shard Storms grant tokens on the spot: "attended" means nothing there.
    expect(f.evaluations.find((e) => e.event.id === "ss-oct-17")!.awaitingTokens).toBe(false);

    // Once received, the tokens move from committed to earned.
    state.events["fs-oct"]!.completed = true;
    state.currentTokens = 2900;
    const after = forecast(cygnus, state, "2026-10-11");
    const fsAfter = after.evaluations.find((e) => e.event.id === "fs-oct")!;
    expect(fsAfter.earned).toEqual({ min: 2500, max: 2500 });
    expect(fsAfter.committed).toEqual({ min: 0, max: 0 });
    expect(after.committedRemaining.min).toBe(f.committedRemaining.min - 2500);
  });

  it("subtracts a declared bonus only once the event is over", () => {
    const state = normalizeState(cygnus, {
      currentTokens: 12000,
      events: {
        "global-battles": { assignments: [3, 3, 3], bonusReceived: true, bonusTokens: 1000 },
      },
    });
    // Before the end the stored bonus is ignored.
    const during = forecast(cygnus, state, "2026-10-20");
    expect(during.evaluations.find((e) => e.event.id === "global-battles")!.bonus).toBe(0);

    // After it: 8,000 from the campaign + the announced 13,310 bonus (which
    // overrides the amount entered before it was known), never forfeited.
    const after = forecast(cygnus, state, "2026-11-01");
    const gb = after.evaluations.find((e) => e.event.id === "global-battles")!;
    expect(gb.bonus).toBe(13310);
    expect(gb.forfeited).toEqual({ min: 0, max: 0 });
    expect(after.eventsEarned).toEqual({ min: 21310, max: 21310 });
  });

  it("uses the entered bonus amount while it is not announced", () => {
    const gbConfig = cygnus.events.find((e) => e.id === "global-battles")!;
    const unannounced = {
      ...cygnus,
      events: cygnus.events.map((e) => (e === gbConfig ? { ...e, bonus: { ...e.bonus!, tokens: undefined } } : e)),
    };
    const state = normalizeState(unannounced, {
      events: { "global-battles": { bonusReceived: true, bonusTokens: 1000 } },
    });
    const after = forecast(unannounced, state, "2026-11-01");
    expect(after.evaluations.find((e) => e.event.id === "global-battles")!.bonus).toBe(1000);
  });
});

describe("assignment order", () => {
  const gb = cygnus.events.find((e) => e.id === "global-battles");
  if (gb?.kind !== "campaign") throw new Error("global-battles must be a campaign");

  it("locks assignments until the previous one is completed", () => {
    // Assignment 1 at 2 of 3 bounties: 2 and 3 are reset.
    expect(enforceAssignmentOrder(gb.assignments, [2, 2, 1])).toEqual([2, 0, 0]);
    // Assignment 1 completed, 2 at 2 of 3 bounties: 3 stays not started.
    expect(enforceAssignmentOrder(gb.assignments, [3, 2, 2])).toEqual([3, 2, 0]);
    // Assignment 2 at the required 3 bounties unlocks assignment 3.
    expect(enforceAssignmentOrder(gb.assignments, [3, 3, 1])).toEqual([3, 3, 1]);
  });

  it("converts progress saved before per-bounty details were known", () => {
    // Assignments 1 and 3 were saved as opaque ("completed" and "not
    // started"); both are now detailed.
    const state = normalizeState(cygnus, {
      events: {
        "global-battles": { assignments: [2, 2, 0], assignmentKinds: ["opaque", "detailed", "opaque"] },
      },
    });
    expect(state.events["global-battles"]!.assignments).toEqual([3, 2, 0]);
    expect(state.events["global-battles"]!.assignmentKinds).toEqual(["detailed", "detailed", "detailed"]);
  });

  it("applies the order to saved answers", () => {
    const state = normalizeState(cygnus, { events: { "noise-floor": { assignments: [2, 4, 4, 4] } } });
    expect(state.events["noise-floor"]!.assignments).toEqual([2, 0, 0, 0]);
  });
});

describe("currentSeries", () => {
  it("picks the newest series that has started", () => {
    expect(currentSeries(cygnus.startDate).id).toBe(cygnus.id);
    expect(currentSeries("2099-01-01").id).toBe(allSeries[0]!.id);
  });

  it("keeps a season current until the next one begins", () => {
    expect(currentSeries("2026-12-31").id).toBe("cygnus");
    expect(currentSeries("2027-01-01").id).toBe("argo");
  });

  it("falls back to the earliest series before any has started", () => {
    expect(currentSeries("2000-01-01").id).toBe(allSeries[allSeries.length - 1]!.id);
  });
});

describe("fmtSchedule", () => {
  /** Format in English so the expectations do not depend on the host locale. */
  const en = (start: string, end: string, today: string, withYear = false) => {
    setLang("en");
    return fmtSchedule(start, end, today, withYear);
  };

  it("shows length and time to start for upcoming events", () => {
    expect(en("2026-11-25", "2026-12-16", "2026-11-06")).toMatch(/· 22 days · starts in 19 days$/);
    expect(en("2026-11-25", "2026-12-16", "2026-11-24")).toMatch(/· starts tomorrow$/);
  });

  it("shows time to end for events in progress", () => {
    expect(en("2026-10-12", "2026-11-11", "2026-11-06")).toMatch(/· 31 days · ends in 5 days$/);
    expect(en("2026-10-12", "2026-11-11", "2026-11-10")).toMatch(/· ends tomorrow$/);
    expect(en("2026-10-12", "2026-11-11", "2026-11-11")).toMatch(/· ends today$/);
  });

  it("shows only the length for finished events", () => {
    expect(en("2026-10-01", "2026-10-28", "2026-11-06")).toMatch(/· 28 days$/);
  });

  it("shows only the countdown for one-day events", () => {
    expect(en("2026-11-07", "2026-11-07", "2026-11-04")).toMatch(/^\S+ \S+ · in 3 days$/);
    expect(en("2026-11-07", "2026-11-07", "2026-11-06")).toMatch(/· tomorrow$/);
    expect(en("2026-11-07", "2026-11-07", "2026-11-07")).toMatch(/· today$/);
    expect(en("2026-11-07", "2026-11-07", "2026-11-08")).not.toContain("·");
  });

  it("can append the year for the season header", () => {
    expect(en("2026-10-01", "2026-12-31", "2026-11-06", true)).toMatch(/ 2026 · 92 days · ends in 55 days$/);
  });

  it("uses Spanish wording", () => {
    setLang("es");
    expect(fmtSchedule("2026-11-25", "2026-12-16", "2026-11-06")).toMatch(/· 22 días · empieza en 19 días$/);
    expect(fmtSchedule("2026-11-07", "2026-11-07", "2026-11-06")).toMatch(/· mañana$/);
    setLang("en");
  });
});
