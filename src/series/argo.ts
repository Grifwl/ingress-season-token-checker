import { oneDayEvents, secondSundays } from "./helpers";
import type { EventConfig, LocalizedText, SeriesConfig } from "./types";

/**
 * Build a free Dispatch campaign of which only the dates and the maximum
 * are known. Every Argo one grants up to 1,500 tokens.
 *
 * The id must never change, not even when the campaign's name or details
 * are announced and its kind switches to "campaign": the answers saved in
 * each agent's browser are keyed by it.
 *
 * @param id - Stable identifier.
 * @param name - Display name.
 * @param startDate - First day (the campaign starts at 18:00 UTC).
 * @param endDate - Last day (the campaign ends at 18:00 UTC).
 * @returns The open event.
 */
function dispatchCampaign(id: string, name: LocalizedText, startDate: string, endDate: string): EventConfig {
  return { id, name, category: "dispatch", startDate, endDate, inPerson: false, kind: "open", maxTokens: 1500 };
}

/**
 * Argo anomaly season (1 January – 30 April 2027).
 *
 * Source: https://ingress.com/news/2027-argo
 *
 * The announcement hides the names of five Dispatch campaigns and of the
 * second Global Op, and gives only the maximum tokens of every campaign.
 * All of them are therefore "open" events, to be detailed as Niantic
 * publishes each one:
 * - Argo: Global Links: rules before it starts (20 January);
 * - campaigns: early January, mid-February, early March, late March and
 *   early April;
 * - second Global Op: mid-March;
 * - Shard Storm sites: separate announcement.
 */
export const argo: SeriesConfig = {
  id: "argo",
  name: "Argo",
  tokenName: { en: "Argo Tokens", es: "Argo Tokens" },
  infoUrl: "https://ingress.com/news/2027-argo",
  startDate: "2027-01-01",
  endDate: "2027-04-30",
  medals: [
    { name: { en: "Bronze", es: "Bronce" }, tokens: 5000, metal: "bronze" },
    { name: { en: "Silver", es: "Plata" }, tokens: 10000, metal: "silver" },
    { name: { en: "Gold", es: "Oro" }, tokens: 20000, metal: "gold" },
    // The wings only show for agents who have recursed; the rest see the
    // plain Gold medal.
    {
      name: { en: "Gold with Recursion Wings", es: "Oro con alas de recursión" },
      tokens: 40000,
      metal: "gold",
    },
  ],
  dailyBounties: {
    // 4 free bounties, as always, plus 4 paid ones (see below). The
    // announcement confirms 10 tokens per bounty and per milestone; the
    // milestones themselves (2nd and 4th bounty) are those of Cygnus.
    bountyTokens: [10, 10, 10, 10, 10, 10, 10, 10],
    milestones: [
      { afterBounties: 2, tokens: 10 },
      { afterBounties: 4, tokens: 10 },
    ],
    relaxedCount: 3,
    freeCount: 4,
    // UNCONFIRMED: whether the 4 paid bounties stay in the store and, if
    // so, grant Argo Tokens (and at which prices they are unlocked) can
    // only be checked once the season starts. Until then they
    // are copied from Cygnus. Once confirmed, update them if needed and
    // drop `paidProvisional`.
    unlockPricing: {
      packs: [
        { days: 1, cmu: 1500 },
        { days: 3, cmu: 3500 },
        { days: 7, cmu: 7000 },
      ],
      cmuStore: [
        { cmu: 2500, eur: 2.09 },
        { cmu: 7000, eur: 4.99 },
        { cmu: 15000, eur: 9.99 },
        { cmu: 32000, eur: 20.99 },
        { cmu: 90000, eur: 49.99 },
        { cmu: 200000, eur: 104.99 },
      ],
      core: { cmu: 10000, eur: 9.99 },
    },
    paidProvisional: true,
  },
  categories: [
    { id: "first-saturday", label: "First Saturday", pluralLabel: "First Saturdays" },
    { id: "second-sunday", label: "Second Sunday", pluralLabel: "Second Sundays" },
    { id: "shard-storm", label: "Shard Storm", pluralLabel: "Shard Storms" },
    {
      id: "global-op",
      label: { en: "Global campaign", es: "Campaña global" },
      pluralLabel: { en: "Global campaigns", es: "Campañas globales" },
    },
    {
      id: "dispatch",
      label: { en: "Dispatch operation", es: "Operación de Dispatch" },
      pluralLabel: { en: "Dispatch operations", es: "Operaciones de Dispatch" },
    },
  ],
  events: [
    // First Saturdays: 2,500 tokens for checking in, once per month. The
    // tokens are granted with the IFS medal tick, by the end of the month.
    ...oneDayEvents(
      {
        idPrefix: "fs",
        name: { en: "First Saturday", es: "First Saturday" },
        category: "first-saturday",
        tokens: 2500,
        tokensGrantedLater: true,
      },
      [
        ["jan", "January", "enero", "2027-01-02"],
        ["feb", "February", "febrero", "2027-02-06"],
        ["mar", "March", "marzo", "2027-03-06"],
        ["apr", "April", "abril", "2027-04-03"],
      ],
    ),

    // Second Sundays: UNCONFIRMED. The announcement does not list them, so
    // they are assumed to grant tokens as in Cygnus (4 bounties of 10
    // tokens each). Drop the note once one is seen granting Argo Tokens.
    ...secondSundays(
      {
        category: "second-sunday",
        notes: {
          en: "Unconfirmed: assumed to grant tokens as in Cygnus, since the season announcement does not mention it.",
          es: "Sin confirmar: se da por hecho que da tokens como en Cygnus, ya que el anuncio de la temporada no lo menciona.",
        },
      },
      [
        ["jan", "January", "enero", "2027-01-10"],
        ["feb", "February", "febrero", "2027-02-14"],
        ["mar", "March", "marzo", "2027-03-14"],
        ["apr", "April", "abril", "2027-04-11"],
      ],
    ),

    // Shard Storms: 2,500 tokens per Saturday for hacking a portal while a
    // shard is there, so they require being at one of the six sites.
    ...oneDayEvents(
      {
        idPrefix: "ss",
        name: { en: "Shard Storm", es: "Shard Storm" },
        category: "shard-storm",
        tokens: 2500,
        notes: {
          en: "Sites not announced yet.",
          es: "Las sedes aún no se han anunciado.",
        },
      },
      [
        ["feb-27", "27 February", "27 de febrero", "2027-02-27"],
        ["mar-20", "20 March", "20 de marzo", "2027-03-20"],
        ["apr-17", "17 April", "17 de abril", "2027-04-17"],
      ],
    ),

    {
      id: "global-links",
      name: "Argo: Global Links",
      category: "global-op",
      startDate: "2027-01-20",
      endDate: "2027-02-09",
      inPerson: false,
      notes: {
        en: "The tokens come from the 3 assignments of Stage 1. Details not published yet.",
        es: "Los tokens se obtienen con las 3 asignaciones de la etapa 1. Aún no se han publicado los detalles.",
      },
      kind: "open",
      maxTokens: 7000,
    },
    {
      // Neutral id: the announcement hides the second half of its name.
      id: "global-op-2",
      name: "Argo: Global ▓▓▓▓▓",
      category: "global-op",
      startDate: "2027-03-25",
      endDate: "2027-04-12",
      inPerson: false,
      notes: {
        en: "Name and details not announced yet (expected in mid-March).",
        es: "Nombre y detalles sin anunciar (previstos para mediados de marzo).",
      },
      kind: "open",
      maxTokens: 7000,
    },

    dispatchCampaign(
      "dispatch-jan",
      { en: "Unannounced campaign – January", es: "Campaña sin anunciar – enero" },
      "2027-01-14",
      "2027-02-03",
    ),
    dispatchCampaign(
      "lunar-new-year",
      { en: "Lunar New Year 2027", es: "Año Nuevo Lunar 2027" },
      "2027-02-03",
      "2027-02-24",
    ),
    dispatchCampaign(
      "valentines-day",
      { en: "Valentine’s Day 2027", es: "San Valentín 2027" },
      "2027-02-10",
      "2027-02-24",
    ),
    dispatchCampaign(
      "dispatch-feb",
      { en: "Unannounced campaign – February", es: "Campaña sin anunciar – febrero" },
      "2027-02-22",
      "2027-03-19",
    ),
    dispatchCampaign(
      "dispatch-mar",
      { en: "Unannounced campaign – March", es: "Campaña sin anunciar – marzo" },
      "2027-03-10",
      "2027-03-30",
    ),
    dispatchCampaign(
      "dispatch-late-mar",
      { en: "Unannounced campaign – late March", es: "Campaña sin anunciar – finales de marzo" },
      "2027-03-30",
      "2027-04-05",
    ),
    dispatchCampaign(
      "dispatch-apr",
      { en: "Unannounced campaign – April", es: "Campaña sin anunciar – abril" },
      "2027-04-08",
      "2027-04-27",
    ),
  ],
};
