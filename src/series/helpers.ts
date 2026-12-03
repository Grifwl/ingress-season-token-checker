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
