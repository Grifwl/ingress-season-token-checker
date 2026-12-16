import type { EventConfig, LocalizedText } from "./types";

/**
 * Build the one-day, all-or-nothing events of a category (First Saturdays,
 * Shard Storms...). Each date becomes its own event, so agents can answer
 * for every occurrence separately.
 *
 * @param base - Fields shared by every occurrence.
 * @param occurrences - Id suffix, English and Spanish date label, ISO date.
 * @returns One fixed event per occurrence.
 */
export function oneDayEvents(
  base: {
    idPrefix: string;
    name: { en: string; es: string };
    category: string;
    tokens: number;
    tokensGrantedLater?: boolean;
    infoUrl?: string;
    notes?: LocalizedText;
  },
  occurrences: [string, string, string, string][],
): EventConfig[] {
  return occurrences.map(([suffix, en, es, date]) => ({
    id: `${base.idPrefix}-${suffix}`,
    name: { en: `${base.name.en} – ${en}`, es: `${base.name.es} – ${es}` },
    category: base.category,
    startDate: date,
    endDate: date,
    inPerson: true,
    kind: "fixed",
    tokens: base.tokens,
    tokensGrantedLater: base.tokensGrantedLater,
    infoUrl: base.infoUrl,
    notes: base.notes,
  }));
}

/**
 * Build the monthly Second Sunday campaigns. Each one is a one-day Dispatch
 * campaign with a single assignment of 4 independent bounties worth 10
 * tokens each: any one of them completes the campaign (and adds a count to
 * the Second Sunday medal), and there is no completion reward. It can be
 * done from anywhere, from 00:00 to 23:59 local time.
 *
 * The season announcements do not list Second Sundays as a token source;
 * the figures were seen in the game (Cygnus, December 2026).
 *
 * @param base - Category and notes shared by every occurrence.
 * @param occurrences - Id suffix, English and Spanish month name, ISO date.
 * @returns One campaign event per occurrence, with ids `2s-<suffix>`.
 */
export function secondSundays(
  base: { category: string; notes?: LocalizedText },
  occurrences: [string, string, string, string][],
): EventConfig[] {
  return occurrences.map(([suffix, en, es, date]) => ({
    id: `2s-${suffix}`,
    name: { en: `Second Sunday – ${en}`, es: `Second Sunday – ${es}` },
    category: base.category,
    startDate: date,
    endDate: date,
    inPerson: false,
    notes: base.notes,
    kind: "campaign",
    assignments: [
      {
        name: { en: "Assignment", es: "Asignación" },
        bounties: [10, 10, 10, 10],
        reward: 0,
        required: 1,
      },
    ],
  }));
}
