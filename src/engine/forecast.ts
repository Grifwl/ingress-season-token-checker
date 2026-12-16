import type { EventConfig, MedalTier, SeriesConfig } from "../series/types";
import { freeDailyTokens, maxDailyTokens, relaxedDailyTokens, tokensForBounties } from "./bounties";
import { addDays, daysBetween, monthsSpanned } from "./dates";
import { evaluateEvent, type EventEvaluation } from "./events";
import { paidDaysCost, type PaidDaysCost } from "./pricing";
import { add, clamp, exact, map, scale, sub, type Range } from "./range";
import type { UserState } from "./state";

/**
 * How many days must be done at the maximum free bounty rate to reach a
 * tier, doing only the easy ("relaxed") bounties on the remaining days.
 * When free bounties are not enough, it also tells on how many days the
 * paid bounties would have to be unlocked on top of every free one.
 */
export interface BountyPlan {
  /** Days needed with every free bounty, or `null` when they are not enough. */
  fullDays: number | null;
  /** Days that can stay at the relaxed rate. */
  relaxedDays: number;
  /** Tokens still missing after doing every free bounty every day (0 if feasible). */
  shortfall: number;
  /**
   * Days with the paid bounties unlocked needed to close the shortfall
   * (0 when there is none), or `null` when not even unlocking them every
   * day is enough or the series has no paid bounties.
   */
  paidDays: number | null;
  /** Tokens still missing after unlocking the paid bounties every day. */
  paidShortfall: number;
  /** Cheapest cost of those paid days, when known. */
  paidCost: PaidDaysCost | null;
}

/**
 * In-person events that grant the same tokens, and are therefore
 * interchangeable: any `count` of the `available` ones close the same gap,
 * whatever their category.
 */
export interface InPersonGroup {
  /** Tokens every event of the group grants. */
  tokens: number;
  /** Events of the group that must be attended. */
  count: number;
  /** Events of the group still left to attend (not ruled out). */
  available: number;
  /**
   * Categories the available events belong to, in config order, with how
   * many events each one has in the group.
   */
  categories: { category: string; count: number }[];
}

/** Minimum in-person events needed to reach a tier at a given bounty rate. */
export interface InPersonPlan {
  /** Daily bounties assumed for every remaining day. */
  bountiesPerDay: number;
  /**
   * Events needed, grouped by the tokens they grant from the most to the
   * least valuable (empty when none are needed), or `null` when even
   * attending every remaining in-person event is not enough.
   */
  needed: InPersonGroup[] | null;
  /**
   * Cost of unlocking the paid bounties every remaining day, when the rate
   * includes paid bounties and their prices are known.
   */
  cost: PaidDaysCost | null;
}

/** Days of daily bounties alone needed to reach a tier at a given rate. */
export interface BountyDays {
  /** Daily bounties assumed for every day. */
  bountiesPerDay: number;
  /**
   * Days needed counting today while its bounties still add tokens, or
   * `null` when the season ends first.
   */
  days: number | null;
  /**
   * Cost of unlocking the paid bounties on those days, when the rate
   * includes paid bounties and their prices are known.
   */
  cost: PaidDaysCost | null;
}

/** Outlook for one medal tier. */
export interface TierAnalysis {
  tier: MedalTier;
  /** Already unlocked with the current total. */
  reached: boolean;
  /**
   * Whether the current pace plus committed events gets there: "yes" even in
   * the worst case, "maybe" only in the best case, "no" otherwise, `null`
   * when there is no pace yet (season not started or on its first day).
   */
  atPace: "yes" | "maybe" | "no" | null;
  /** Bounty effort needed with committed events, worst and best case. */
  bountyPlan: { pessimistic: BountyPlan; optimistic: BountyPlan };
  /**
   * In-person events needed at the relaxed, the maximum free and the maximum
   * paid bounty rates.
   */
  inPerson: InPersonPlan[];
  /**
   * Days needed with daily bounties alone (no event tokens) at the relaxed,
   * the maximum free and the maximum paid bounty rates.
   */
  bountyDays: BountyDays[];
}

/**
 * Inconsistency detected in the agent's input. Returned as a code rather than
 * a message so that the UI can translate it.
 */
export type ForecastWarning =
  /** Declared event tokens exceed the current total. */
  | { code: "events-exceed-total" }
  /**
   * The total is only possible if the paid daily bounties were unlocked on
   * at least `days` days.
   */
  | { code: "paid-bounties"; days: number; cost: PaidDaysCost | null }
  /** The total is higher than bounties (paid ones included) and declared events can explain. */
  | { code: "unexplained-tokens"; dailyMax: number };

/** Full result of a forecast. */
export interface Forecast {
  season: "upcoming" | "running" | "over";
  /** Length of the season in days. */
  totalDays: number;
  /** Whole days already elapsed (today excluded). */
  elapsedDays: number;
  /** Days after today until the end of the season. */
  remainingDays: number;
  /** Whether today is a season day whose bounties can still be done. */
  todayInSeason: boolean;
  /** Tokens from the bounties done today. */
  todayTokens: number;
  /** Tokens per day at the relaxed, maximum free and maximum paid bounty rates. */
  dailyRelaxed: number;
  dailyFree: number;
  dailyMax: number;
  /** Event tokens already included in the current total. */
  eventsEarned: Range;
  /** Tokens obtained from daily bounties before today. */
  pastBountyTokens: Range;
  /** Average daily bounty tokens per elapsed day, `null` without history. */
  averagePerDay: Range | null;
  /** Event tokens still to come from events marked "yes". */
  committedRemaining: Range;
  /**
   * Final total if the pace is kept, `null` without history. What is added
   * to the current total is rounded down to a multiple of
   * {@link tokenStep}, since tokens only come in those amounts.
   */
  projection: Range | null;
  tiers: TierAnalysis[];
  evaluations: EventEvaluation[];
  /** Events marked "maybe" that could still grant tokens. */
  undecided: EventEvaluation[];
  /** Inconsistencies detected in the input. */
  warnings: ForecastWarning[];
}

/**
 * Compute the full forecast for a series.
 *
 * The approach:
 * 1. Event tokens already earned are subtracted from the current total (and
 *    today's bounties) to isolate what came from past daily bounties.
 * 2. Dividing by the elapsed days gives the agent's daily pace.
 * 3. The pace is extended over the remaining days and committed events are
 *    added to project the final total.
 * 4. For every medal tier we also work out how many "maximum bounty" days or
 *    in-person events would be needed if the pace is not enough.
 *
 * Every uncertain figure is an interval, so the output reports worst and
 * best cases instead of a falsely precise number.
 *
 * @param config - Series config.
 * @param state - Agent's answers.
 * @param today - Forecast date (`YYYY-MM-DD`).
 * @returns The forecast.
 */
export function forecast(config: SeriesConfig, state: UserState, today: string): Forecast {
  const bounty = config.dailyBounties;
  const dailyMax = maxDailyTokens(bounty);
  const dailyFree = freeDailyTokens(bounty);
  const dailyRelaxed = relaxedDailyTokens(bounty);
  const totalDays = daysBetween(config.startDate, config.endDate) + 1;

  // Position of the forecast date within the season.
  let season: Forecast["season"];
  let elapsedDays: number;
  let remainingDays: number;
  if (today < config.startDate) {
    season = "upcoming";
    elapsedDays = 0;
    remainingDays = totalDays;
  } else if (today > config.endDate) {
    season = "over";
    elapsedDays = totalDays;
    remainingDays = 0;
  } else {
    season = "running";
    elapsedDays = daysBetween(config.startDate, today);
    remainingDays = daysBetween(today, config.endDate);
  }
  const todayInSeason = season === "running";
  const todayTokens = todayInSeason ? tokensForBounties(bounty, state.bountiesToday) : 0;
  const current = state.currentTokens;

  const evaluations = config.events.map((e) =>
    evaluateEvent(e, state.events[e.id] ?? fallbackState(), today),
  );
  // Declared bonuses are already part of the current total, like any other
  // earned event tokens, so they are subtracted along with them.
  const eventsEarned = add(...evaluations.map((e) => add(e.earned, exact(e.bonus))));
  const committedRemaining = add(...evaluations.map((e) => e.committed));
  const undecided = evaluations.filter(
    (e) => !e.awaitingTokens && e.state.intent === "maybe" && e.potential.max > 0,
  );

  /**
   * Cheapest cost of unlocking the paid bounties on a number of consecutive
   * days starting on `first`. A day whose paid bounties are already done
   * (today) was already paid for, so it is not bought again.
   */
  const pricing = bounty.unlockPricing;
  const paidExtra = dailyMax - dailyFree;
  const todayPaid = todayInSeason && state.bountiesToday > bounty.freeCount;
  const paidCost = (days: number, first: string): PaidDaysCost | null => {
    if (!pricing || days <= 0) return null;
    const toBuy = days - (todayPaid && first === today ? 1 : 0);
    return toBuy > 0 ? paidDaysCost(pricing, toBuy, monthsSpanned(first, addDays(first, days - 1))) : null;
  };
  // First day after today that still belongs to the season.
  const nextDay = season === "upcoming" ? config.startDate : addDays(today, 1);

  // Step 1: tokens attributable to past daily bounties. Free bounties are
  // the normal ceiling; above it the total is only possible with paid
  // bounties, and above the paid ceiling something is missing.
  const warnings: ForecastWarning[] = [];
  const rawPast = sub(exact(current - todayTokens), eventsEarned);
  const freeCap = elapsedDays * dailyFree;
  const pastCap = elapsedDays * dailyMax;
  if (rawPast.max < 0) {
    warnings.push({ code: "events-exceed-total" });
  } else if (rawPast.min > pastCap) {
    warnings.push({ code: "unexplained-tokens", dailyMax });
  } else if (rawPast.min > freeCap && paidExtra > 0) {
    const days = Math.ceil((rawPast.min - freeCap) / paidExtra);
    // The paid days could be any of the elapsed ones, so the cost allows
    // one subscription per month of the elapsed period.
    const lastElapsed = addDays(config.startDate, elapsedDays - 1);
    const cost = pricing ? paidDaysCost(pricing, days, monthsSpanned(config.startDate, lastElapsed)) : null;
    warnings.push({ code: "paid-bounties", days, cost });
  }
  const pastBountyTokens = clamp(rawPast, 0, pastCap);

  // Step 2: daily pace.
  const averagePerDay = elapsedDays > 0 ? scale(pastBountyTokens, 1 / elapsedDays) : null;

  /**
   * Bounty tokens still to come at a given daily rate: every remaining day
   * plus whatever today's unfinished bounties would add.
   */
  const futureBounties = (rate: Range): Range =>
    add(
      scale(rate, remainingDays),
      todayInSeason ? map(rate, (v) => Math.max(0, v - todayTokens)) : exact(0),
    );

  // Step 3: projection at the current pace. The average pace is fractional,
  // but tokens are always granted in whole steps (10 in every series so
  // far), so what is still to come is rounded down to the step: the result
  // must be a total the agent can actually have. The current total is left
  // as typed, so an odd total does not shift the projection.
  const step = tokenStep(config);
  const projection = averagePerDay
    ? add(
        exact(current),
        map(add(futureBounties(averagePerDay), committedRemaining), (v) => Math.floor(v / step) * step),
      )
    : null;

  // Step 4: per-tier analysis.
  const tiers = config.medals.map((tier): TierAnalysis => {
    let atPace: TierAnalysis["atPace"] = null;
    if (projection) {
      atPace = projection.min >= tier.tokens ? "yes" : projection.max >= tier.tokens ? "maybe" : "no";
    }
    const plan = (committed: number) =>
      bountyPlan({
        target: tier.tokens,
        base: current + committed,
        remainingDays,
        todayInSeason,
        todayTokens,
        dailyRelaxed,
        dailyMax: dailyFree,
        dailyPaid: dailyMax,
        // Regular days are used first, so paid days start tomorrow unless
        // today is needed too.
        costOfPaidDays: (days, withToday) => paidCost(days, withToday ? today : nextDay),
      });
    const rates = [...new Set([bounty.relaxedCount, bounty.freeCount, bounty.bountyTokens.length])];
    const isPaid = (count: number) => count > bounty.freeCount;
    return {
      tier,
      reached: current >= tier.tokens,
      atPace,
      bountyPlan: { pessimistic: plan(committedRemaining.min), optimistic: plan(committedRemaining.max) },
      inPerson: rates.map((count) => {
        const rate = tokensForBounties(bounty, count);
        // At a paid rate every remaining day is paid, today included while
        // its bounties still add tokens.
        const withToday = todayInSeason && rate > todayTokens;
        return {
          bountiesPerDay: count,
          needed: inPersonNeeded(tier.tokens, current + futureBounties(exact(rate)).min, evaluations),
          cost: isPaid(count) ? paidCost(remainingDays + (withToday ? 1 : 0), withToday ? today : nextDay) : null,
        };
      }),
      bountyDays: rates.map((count) => {
        const rate = tokensForBounties(bounty, count);
        const days = daysToReach({
          target: tier.tokens,
          current,
          rate,
          remainingDays,
          todayInSeason,
          todayTokens,
        });
        // daysToReach starts counting today while it still adds tokens.
        const first = todayInSeason && rate > todayTokens ? today : nextDay;
        return { bountiesPerDay: count, days, cost: isPaid(count) && days ? paidCost(days, first) : null };
      }),
    };
  });

  return {
    season,
    totalDays,
    elapsedDays,
    remainingDays,
    todayInSeason,
    todayTokens,
    dailyRelaxed,
    dailyFree,
    dailyMax,
    eventsEarned,
    pastBountyTokens,
    averagePerDay,
    committedRemaining,
    projection,
    tiers,
    evaluations,
    undecided,
    warnings,
  };
}

/**
 * Smallest amount every token total of the series is a multiple of: the
 * greatest common divisor of every reward it grants (daily bounties,
 * milestones and events).
 *
 * The smallest reward is not enough: with rewards of 10 and 25 a total of
 * 35 is possible, and rounding it to a multiple of 10 would lose tokens.
 * The divisor is the step every sum of rewards falls on.
 *
 * @param config - Series config.
 * @returns The step (1 when nothing better is known).
 */
export function tokenStep(config: SeriesConfig): number {
  const b = config.dailyBounties;
  const amounts = [...b.bountyTokens, ...b.milestones.map((m) => m.tokens), ...config.events.flatMap(eventRewards)];
  const gcd = (x: number, y: number): number => (y === 0 ? x : gcd(y, x % y));
  // Only positive whole amounts say anything about the step.
  const step = amounts.filter((a) => Number.isInteger(a) && a > 0).reduce(gcd, 0);
  return step > 0 ? step : 1;
}

/**
 * Every separate reward an event can grant.
 *
 * @param event - Event config.
 * @returns Token amounts (bounties, assignment rewards, totals or maxima).
 */
function eventRewards(event: EventConfig): number[] {
  switch (event.kind) {
    case "fixed":
      return [event.tokens];
    case "campaign":
      return event.assignments.flatMap((a) => ("bounties" in a ? [...a.bounties, a.reward] : [a.total]));
    case "open":
      // Only the maximum is known; its unpublished parts are assumed to
      // follow the same step.
      return [event.maxTokens];
  }
}

/**
 * State used for an event missing from the user's answers. `normalizeState`
 * normally prevents this; it only guards against hand-built states.
 *
 * @returns A neutral state that commits to nothing.
 */
function fallbackState() {
  return {
    intent: "no" as const,
    completed: false,
    attended: false,
    assignments: [],
    assignmentKinds: [],
    closedAssignments: [],
    plan: "full" as const,
    earnedMin: 0,
    earnedMax: 0,
    bonusReceived: false,
    bonusTokens: 0,
  };
}

/** Inputs of {@link bountyPlan}. */
interface BountyPlanInput {
  target: number;
  /** Current tokens plus committed event tokens. */
  base: number;
  remainingDays: number;
  todayInSeason: boolean;
  todayTokens: number;
  dailyRelaxed: number;
  /** Tokens per day doing every free bounty. */
  dailyMax: number;
  /** Tokens per day doing the paid bounties too (defaults to `dailyMax`). */
  dailyPaid?: number;
  /**
   * Cost of unlocking the paid bounties on a number of days, starting today
   * or tomorrow. Omitted when prices are unknown.
   */
  costOfPaidDays?: (days: number, withToday: boolean) => PaidDaysCost | null;
}

/**
 * Minimum number of maximum-bounty days needed to reach a target, doing the
 * relaxed amount on every other day. When even every free bounty every day
 * falls short, it works out on how many of those days the paid bounties
 * must be unlocked as well.
 *
 * Today counts as an available day only while its bounties are not all done;
 * its extra potential can be smaller than a regular day's (some bounties are
 * already done), so regular days are used first.
 *
 * @param input - Target, base tokens and calendar position.
 * @returns The plan.
 */
export function bountyPlan(input: BountyPlanInput): BountyPlan {
  const { target, base, remainingDays, todayInSeason, todayTokens, dailyRelaxed, dailyMax } = input;
  const dailyPaid = input.dailyPaid ?? dailyMax;
  const todayOpen = todayInSeason && todayTokens < dailyMax;
  const daysLeft = remainingDays + (todayOpen ? 1 : 0);
  const noPaid = { paidDays: 0, paidShortfall: 0, paidCost: null };

  const relaxedTotal =
    base + dailyRelaxed * remainingDays + (todayInSeason ? Math.max(0, dailyRelaxed - todayTokens) : 0);
  const deficit = target - relaxedTotal;
  if (deficit <= 0) return { fullDays: 0, relaxedDays: daysLeft, shortfall: 0, ...noPaid };

  const dayExtra = dailyMax - dailyRelaxed;
  const todayExtra = todayOpen ? dailyMax - Math.max(dailyRelaxed, todayTokens) : 0;

  if (dayExtra > 0) {
    const n = Math.ceil(deficit / dayExtra);
    if (n <= remainingDays) return { fullDays: n, relaxedDays: daysLeft - n, shortfall: 0, ...noPaid };
  }
  const leftover = deficit - dayExtra * remainingDays;
  if (todayOpen && todayExtra >= leftover) {
    return { fullDays: remainingDays + 1, relaxedDays: 0, shortfall: 0, ...noPaid };
  }
  const shortfall = leftover - todayExtra;

  // Free bounties every day are not enough: same greedy approach with the
  // paid bounties on top of every free one, regular days first, then today.
  const paidExtra = dailyPaid - dailyMax;
  const todayPaidOpen = todayInSeason && todayTokens < dailyPaid;
  const todayPaidExtra = todayPaidOpen ? dailyPaid - Math.max(dailyMax, todayTokens) : 0;
  const short = { fullDays: null, relaxedDays: 0, shortfall };
  const paid = (days: number, withToday: boolean): BountyPlan => ({
    ...short,
    paidDays: days,
    paidShortfall: 0,
    paidCost: input.costOfPaidDays?.(days, withToday) ?? null,
  });
  if (paidExtra > 0) {
    const n = Math.ceil(shortfall / paidExtra);
    if (n <= remainingDays) return paid(n, false);
  }
  const paidLeftover = shortfall - paidExtra * remainingDays;
  if (todayPaidOpen && todayPaidExtra >= paidLeftover) return paid(remainingDays + 1, true);
  return { ...short, paidDays: null, paidShortfall: paidLeftover - todayPaidExtra, paidCost: null };
}

/** Inputs of {@link daysToReach}. */
interface DaysToReachInput {
  target: number;
  /** Current tokens. */
  current: number;
  /** Tokens per day from daily bounties. */
  rate: number;
  remainingDays: number;
  todayInSeason: boolean;
  todayTokens: number;
}

/**
 * Days of daily bounties alone needed to reach a target at a fixed rate.
 *
 * Event tokens are deliberately left out: their dates and amounts are
 * uncertain, while daily bounties give a figure the agent can count on.
 * Today counts as the first day only while doing the rest of its bounties
 * still adds tokens at this rate.
 *
 * @param input - Target, current tokens, daily rate and calendar position.
 * @returns Days needed (0 if already reached), or `null` when the season
 *   ends first.
 */
export function daysToReach(input: DaysToReachInput): number | null {
  const { target, current, rate, remainingDays, todayInSeason, todayTokens } = input;
  const missing = target - current;
  if (missing <= 0) return 0;
  if (rate <= 0) return null;

  const todayGain = todayInSeason ? Math.max(0, rate - todayTokens) : 0;
  const days = todayGain > 0 ? 1 + Math.ceil(Math.max(0, missing - todayGain) / rate) : Math.ceil(missing / rate);
  const available = remainingDays + (todayGain > 0 ? 1 : 0);
  return days <= available ? days : null;
}

/**
 * Minimum in-person events needed to reach a target, assuming every remote
 * event not ruled out ("yes" or "maybe") is completed at its potential and
 * that the tokens of attended events are eventually granted.
 *
 * Events are picked greedily from the most to the least valuable, which
 * minimises the number of trips needed. Events that grant the same tokens
 * are interchangeable, so they are grouped rather than picked one by one:
 * picking them individually would turn the order they are listed in into
 * an arbitrary mix of categories (e.g. "3 First Saturdays and 1 Shard
 * Storm" when any 4 of them would do).
 *
 * @param target - Tokens to reach.
 * @param base - Current tokens plus future bounty tokens.
 * @param evaluations - Evaluated events.
 * @returns Groups of events needed, or `null` when it cannot be reached.
 */
export function inPersonNeeded(
  target: number,
  base: number,
  evaluations: EventEvaluation[],
): InPersonPlan["needed"] {
  const open = evaluations.filter((e) => (e.awaitingTokens || e.state.intent !== "no") && e.potential.min > 0);
  // Events already attended and awaiting their tokens are certain, not a
  // trip still to make, so they count towards the base like remote events.
  const certain = (e: EventEvaluation) => !e.event.inPerson || e.awaitingTokens;
  let total = base + open.filter(certain).reduce((s, e) => s + e.potential.min, 0);

  // Group the trips still to make by the tokens they grant. Map insertion
  // order keeps the categories of each group in config order.
  const byTokens = new Map<number, EventEvaluation[]>();
  for (const lever of open.filter((e) => !certain(e))) {
    const group = byTokens.get(lever.potential.min) ?? [];
    group.push(lever);
    byTokens.set(lever.potential.min, group);
  }

  // Same greedy approach as picking events one by one, most valuable first,
  // but a whole group at a time: from the last group needed, only as many
  // events as close the gap.
  const needed: InPersonGroup[] = [];
  for (const [tokens, events] of [...byTokens].sort((a, b) => b[0] - a[0])) {
    if (total >= target) break;
    const count = Math.min(events.length, Math.ceil((target - total) / tokens));
    total += count * tokens;
    const categories = new Map<string, number>();
    for (const e of events) categories.set(e.event.category, (categories.get(e.event.category) ?? 0) + 1);
    needed.push({
      tokens,
      count,
      available: events.length,
      categories: [...categories].map(([category, n]) => ({ category, count: n })),
    });
  }
  if (total < target) return null;
  return needed;
}
