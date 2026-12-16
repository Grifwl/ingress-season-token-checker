import type { LocalizedText } from "../series/types";

/**
 * Interface translations.
 *
 * English is the default; Spanish is chosen automatically when the browser
 * prefers it (or a language usually read by Spanish speakers in Spain, such
 * as Catalan), and the visitor can switch manually. The choice is remembered
 * per browser.
 *
 * Messages are functions so that every parameter is typed and every
 * language is forced to provide every message. Parameters arrive already
 * formatted (numbers with the right separators, HTML-escaped names...), and
 * some messages return HTML with emphasis on the key figures.
 */

/** Supported interface languages. */
export type Lang = "en" | "es";

/** Languages offered in the language picker, with their own names. */
export const LANGUAGES: { code: Lang; name: string }[] = [
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
];

const STORAGE_KEY = "season-token-checker:lang";

/** Current language. */
let current: Lang = detectLanguage();

/**
 * Pick the initial language: the saved choice if any, otherwise the first
 * supported language in the browser preferences, otherwise English.
 *
 * @returns Detected language.
 */
function detectLanguage(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "es") return saved;
  } catch {
    // Storage unavailable: fall through to browser preferences.
  }
  const prefs = typeof navigator !== "undefined" ? navigator.languages ?? [navigator.language] : [];
  for (const tag of prefs) {
    const base = tag.toLowerCase().split("-")[0];
    if (base === "en") return "en";
    // Languages of Spain other than Spanish: Spanish is closer than English.
    if (base === "es" || base === "ca" || base === "gl" || base === "eu") return "es";
  }
  return "en";
}

/**
 * Current interface language.
 *
 * @returns Language code.
 */
export function getLang(): Lang {
  return current;
}

/**
 * Change and remember the interface language.
 *
 * @param lang - New language.
 */
export function setLang(lang: Lang): void {
  current = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignored: the choice just will not be remembered.
  }
}

/**
 * BCP 47 locale used for number and date formatting.
 *
 * @returns e.g. "en-GB" or "es-ES".
 */
export function locale(): string {
  return current === "es" ? "es-ES" : "en-GB";
}

/**
 * Resolve a config text in the current language.
 *
 * @param text - Plain or localized text.
 * @returns The translation, falling back to English.
 */
export function tx(text: LocalizedText): string {
  return typeof text === "string" ? text : text[current] ?? text.en;
}

/**
 * Choose singular or plural.
 *
 * @param n - Count.
 * @param one - Singular form.
 * @param many - Plural form.
 */
const pl = (n: number, one: string, many: string) => (n === 1 ? one : many);

const en = {
  pageTitle: (series: string) => `${series} token forecast`,
  indexTitle: "Ingress season token forecast",
  indexIntro: "Find out which season medal you are heading for, and what it takes to reach the next one.",
  allSeries: "Ingress seasons",
  notFoundTitle: "Series not found",
  notFound: (slug: string) => `There is no forecast for “${slug}”.`,
  seeAllSeries: "See every series",
  officialAnnouncement: "official announcement",
  language: "Language",

  yourStatus: "Your status",
  date: "Date",
  currentTokens: (tokenName: string) => `Current ${tokenName}`,
  bountiesToday: "Daily bounties done today",
  bountiesOption: (n: number, tokens: string) => `${n} (${tokens} tokens)`,
  bountiesOptionPaid: (n: number, tokens: string) => `${n} (${tokens} tokens, paid)`,

  tokenSources: "Token sources",
  dailyBounties: "Daily Research Bounties",
  dailyBountiesInfo: (relaxed: number) =>
    `Every day of the season. The first ${relaxed} are usually doable from home; ` +
    "the forecast calls that a <em>relaxed</em> day.",
  paidBountiesInfo: (from: number, to: number, packs: string) =>
    `Bounties ${from}–${to} have to be unlocked with CMU: ${packs}.`,
  paidBountiesProvisional:
    "Provisional: it is not confirmed that the paid bounties will stay in the store this season, nor that they " +
    "will grant tokens. For now they are shown as in the previous season, with the same prices.",
  unlockPack: (days: number, cmu: string) => `${days} ${pl(days, "day", "days")} for ${cmu} CMU`,
  bountiesColumn: "Bounties",
  tokensPerDayColumn: "Tokens / day",
  freeBountiesTitle: "Free",
  paidBountiesTitle: "Paid",
  cost: (cmu: string, eur: string, eurCore: string | null, subs: number, subsEur: string) =>
    `≈ ${cmu} CMU: ${eur}, or ${eurCore === null ? "no extra cost" : eurCore} with C.O.R.E. ` +
    `(using the CMU of ${subs} ${pl(subs, "subscription", "subscriptions")}, ${subsEur})`,

  phaseUpcoming: "Upcoming",
  phaseActive: "In progress",
  phasePast: "Finished",
  inPerson: "In person",
  remote: "Remote",
  upTo: (dates: string, max: string) => `${dates} · up to ${max} tokens`,
  durationDays: (n: number) => `${n} ${pl(n, "day", "days")}`,
  relativeDays: (n: number) => (n === 0 ? "today" : n === 1 ? "tomorrow" : `in ${n} days`),
  startsWhen: (when: string) => `starts ${when}`,
  endsWhen: (when: string) => `ends ${when}`,
  yourPlan: "Your plan",
  intentYes: "I'll do it",
  intentMaybe: "Not sure",
  intentNo: "I won't",
  gotTokens: "I got these tokens",
  attendedPending: "I attended; tokens not received yet",
  bountiesDone: (k: number, n: number) => `${k} of ${n} bounties`,
  bountiesDoneClosed: (k: number, n: number) => `${k} of ${n} bounties · assignment closed`,
  closedAssignment: "Closed: the missing bounties can no longer be done.",
  detailedAssignment: (bounties: string, reward: string, required: number, n: number) =>
    `${bounties} + ${reward} on completing ${required} of ${n}`,
  detailedAssignmentNoReward: (bounties: string, required: number, n: number) =>
    `${bounties}; completed with ${required} of ${n}`,
  opaqueAssignment: (total: string) => `${total} in total`,
  noBountyDetails: "Per-bounty details not available.",
  lockedAssignment: "Locked until the previous assignment is completed.",
  assignmentsDone: (k: number, n: number) => `${k} of ${n} assignments`,
  stageDetail: (tokens: string) => `${tokens}, one per assignment completed in order`,
  lockedStage: "Locked until the previous stage is completed.",
  notStarted: "Not started",
  inProgress: "In progress",
  completed: "Completed",
  pendingAssignments: "Assignments still to complete",
  pendingAssignmentsHint: "How you plan to finish the assignments you have not completed yet.",
  planFull: "Every bounty (maximum tokens)",
  planMinimum: "Only the bounties required to complete them",
  earnedAtLeast: "Tokens earned so far (at least)",
  earnedAtMost: "…and at most",
  earnedSummary: (x: string) => `Earned ${x}`,
  toEarnSummary: (x: string) => `+${x} to earn`,
  availableSummary: (x: string) => `${x} still available`,
  lostSummary: (x: string) => `${x} lost`,
  bonusReceived: (bonus: string) => `${bonus}: received`,
  bonusTokens: "Bonus tokens received",
  bonusSummary: (x: string) => `+${x} bonus`,

  forecast: "Forecast",
  warnEventsExceed:
    "The event tokens you declared add up to more than your current total. " +
    "Check your current tokens and your event progress.",
  warnUnexplained: (dailyMax: string) =>
    `Your total is higher than daily bounties (max ${dailyMax}/day, paid ones included) and your declared ` +
    "events can explain. You may have forgotten to declare an event.",
  warnPaidBounties: (days: number) =>
    `Your total is only possible if you unlocked the paid daily bounties on at least ${days} ` +
    `${pl(days, "day", "days")} (or if you forgot to declare an event).`,
  costNote:
    "Costs are the cheapest combination of purchases within the dates involved, ignoring CMU you already had. " +
    "With C.O.R.E., the CMU included in the monthly subscription (one per month) are free, since you pay " +
    "it anyway; only the extra CMU are counted, and the subscriptions used are shown apart.",
  daysElapsed: "Days elapsed",
  daysOf: (e: number, t: number) => `${e} of ${t}`,
  daysLeftAfterToday: (n: number) => `${n} ${pl(n, "day", "days")} left after today`,
  season: "Season",
  notStartedSeason: "Not started",
  daysInTotal: (n: number) => `${n} days in total`,
  finished: "Finished",
  eventTokensEarned: "Event tokens earned",
  pastBountyTokens: "Daily bounty tokens before today",
  yourPace: "Your pace",
  perDay: (x: string) => `${x} / day`,
  paceBounties: (x: string, approx: boolean) => `${approx ? "≈ " : ""}${x} bounties a day`,
  paceMix: (upperDays: number, upper: number, lowerDays: number, lower: number, paid: boolean) =>
    `equivalent to ${upperDays} ${pl(upperDays, "day", "days")} of ${upper}${paid ? " (paid)" : ""} ` +
    `and ${lowerDays} of ${lower}`,
  committedToCome: "Committed event tokens to come",
  committedHint: "events marked “I'll do it”",
  projectedTotal: "Projected final total",
  noMedal: "No medal",

  alreadyUnlocked: "✔ Already unlocked.",
  paceYes: "✔ You get there at your current pace with the events you committed to.",
  paceMaybe: (projection: string) =>
    `≈ At your current pace you end at ${projection}: you only get there in the best case.`,
  paceNo: (symbol: string, projection: string, missing: string) =>
    `${symbol} At your current pace you end at ${projection}, <strong>${missing} short</strong>.`,
  bountyDaysPrefix: "With daily bounties alone you get there",
  bountyDaysIn: (days: number, n: number) =>
    `in <strong>${days} ${pl(days, "day", "days")}</strong> with ${n} a day`,
  bountyDaysNever: (n: number) => `not before the season ends with ${n} a day`,
  planRelaxedEnough: (relaxed: number, tokens: string) =>
    `${relaxed} bounties a day (${tokens} tokens) are enough`,
  planFullDays: (all: number, days: number, relaxed: number, otherDays: number) =>
    `do all ${all} bounties on <strong>${days} ${pl(days, "day", "days")}</strong>; ` +
    `${relaxed} are enough on the other ${otherDays} ${pl(otherDays, "day", "days")}`,
  planShort: (all: number, shortfall: string) =>
    `even with ${all} bounties every day you are ${shortfall} tokens short`,
  planPaidDays: (days: number) =>
    `; unlocking the paid bounties on <strong>${days} ${pl(days, "day", "days")}</strong> closes the gap`,
  planPaidShort: (shortfall: string) =>
    `; not even unlocking the paid bounties every day is enough (${shortfall} tokens short)`,
  bestCase: (text: string) => ` (best case: ${text})`,
  withCommitted: (text: string) => `With the events you committed to, ${text}.`,
  inPersonPrefix: (n: number, cost: string) =>
    `With ${n} bounties a day${cost} and every remote event you have not ruled out completed,`,
  inPersonImpossible: "not reachable even attending every remaining in-person event.",
  inPersonNone: "no in-person event is needed.",
  inPersonNeeded: (list: string) => `attend at least ${list}.`,
  inPersonGroupSome: (count: number, available: number, cats: string) =>
    `<strong>${count} of the ${available}</strong> in-person events left (${cats})`,
  inPersonGroupAll: (count: number, cats: string) => `<strong>all ${count}</strong> in-person events left (${cats})`,
  inPersonGroupOnly: (cats: string) => `<strong>the only</strong> in-person event left (${cats})`,
  inPersonGroupTokens: (tokens: string) => `, ${tokens} tokens each`,
  and: " and ",
  notDecided: "Not decided yet",

  sourceCode: "Source code",
  trademarkDisclaimer:
    "Ingress is a trademark of Niantic Spatial. This site is not affiliated with or endorsed by Niantic Spatial.",
  privacyTitle: "Privacy",
  privacyUpdated: "Last updated: 1 November 2026",
  privacyOwnerTitle: "Who runs this site",
  privacyOwner: (owner: string) =>
    `This site and the grifwl.blue domain are run by ${owner}, an Ingress agent, as a personal, ` +
    "non-commercial project.",
  privacyStoredTitle: "What is stored",
  privacyStored:
    "Your answers on each season page and your language choice are saved in your own browser " +
    "(<code>localStorage</code>), so they are still there next time. They are never sent anywhere: every " +
    "calculation runs on your device. You can delete them at any time by clearing this site's data in your browser.",
  privacyNotCollectedTitle: "What is not collected",
  privacyNotCollected:
    "No cookies, no analytics or tracking, no ads and no accounts. " +
    "The site loads no third-party resources such as fonts or scripts.",
  privacyHostingTitle: "Hosting",
  privacyHosting: (policy: string) =>
    "The site is served by Cloudflare. Like any web host, Cloudflare processes the technical data needed " +
    `to deliver the pages, such as your IP address (see ${policy}). The site owner keeps no access logs.`,
  cloudflarePolicy: "Cloudflare's privacy policy",
  privacyLinksTitle: "External links",
  privacyLinks: "Links to ingress.com and other sites lead to pages governed by their own privacy policies.",
  privacyContactTitle: "Contact",
  privacyContact: (issue: string, owner: string) =>
    `For questions or problems, open ${issue} or contact ${owner}.`,
  githubIssue: "an issue on GitHub",
};

/** Shape every language must implement. */
export type Messages = typeof en;

const es: Messages = {
  pageTitle: (series) => `Previsión de tokens de ${series}`,
  indexTitle: "Previsión de tokens de temporada de Ingress",
  indexIntro: "Descubre a qué medalla de temporada te diriges y qué necesitas para llegar a la siguiente.",
  allSeries: "Temporadas de Ingress",
  notFoundTitle: "Serie no encontrada",
  notFound: (slug) => `No hay previsión para «${slug}».`,
  seeAllSeries: "Ver todas las series",
  officialAnnouncement: "anuncio oficial",
  language: "Idioma",

  yourStatus: "Tu situación",
  date: "Fecha",
  currentTokens: (tokenName) => `${tokenName} actuales`,
  bountiesToday: "Bounties diarios hechos hoy",
  bountiesOption: (n, tokens) => `${n} (${tokens} tokens)`,
  bountiesOptionPaid: (n, tokens) => `${n} (${tokens} tokens, de pago)`,

  tokenSources: "Fuentes de tokens",
  dailyBounties: "Bounties diarios de investigación",
  dailyBountiesInfo: (relaxed) =>
    `Todos los días de la temporada. Los ${relaxed} primeros se suelen poder hacer desde casa; ` +
    "la previsión lo llama un día <em>relajado</em>.",
  paidBountiesInfo: (from, to, packs) => `Los bounties ${from}–${to} se desbloquean con CMU: ${packs}.`,
  paidBountiesProvisional:
    "Provisional: no está confirmado que los bounties de pago sigan en la tienda esta temporada ni que den " +
    "tokens. Por ahora se muestran como en la temporada anterior, con los mismos precios.",
  unlockPack: (days, cmu) => `${days} ${pl(days, "día", "días")} por ${cmu} CMU`,
  bountiesColumn: "Bounties",
  tokensPerDayColumn: "Tokens / día",
  freeBountiesTitle: "Gratuitos",
  paidBountiesTitle: "De pago",
  cost: (cmu, eur, eurCore, subs, subsEur) =>
    `≈ ${cmu} CMU: ${eur}, o ${eurCore === null ? "sin coste adicional" : eurCore} con C.O.R.E. ` +
    `(usando los CMU de ${subs} ${pl(subs, "suscripción", "suscripciones")}, ${subsEur})`,

  phaseUpcoming: "Próximamente",
  phaseActive: "En curso",
  phasePast: "Terminado",
  inPerson: "Presencial",
  remote: "En remoto",
  upTo: (dates, max) => `${dates} · hasta ${max} tokens`,
  durationDays: (n) => `${n} ${pl(n, "día", "días")}`,
  relativeDays: (n) => (n === 0 ? "hoy" : n === 1 ? "mañana" : `en ${n} días`),
  startsWhen: (when) => `empieza ${when}`,
  endsWhen: (when) => `termina ${when}`,
  yourPlan: "Tu plan",
  intentYes: "Lo haré",
  intentMaybe: "No lo sé",
  intentNo: "No lo haré",
  gotTokens: "Ya tengo estos tokens",
  attendedPending: "Asistí; aún no he recibido los tokens",
  bountiesDone: (k, n) => `${k} de ${n} bounties`,
  bountiesDoneClosed: (k, n) => `${k} de ${n} bounties · asignación cerrada`,
  closedAssignment: "Cerrada: los bounties que faltaban ya no se pueden hacer.",
  detailedAssignment: (bounties, reward, required, n) =>
    `${bounties} + ${reward} al completar ${required} de ${n}`,
  detailedAssignmentNoReward: (bounties, required, n) =>
    `${bounties}; se completa con ${required} de ${n}`,
  opaqueAssignment: (total) => `${total} en total`,
  noBountyDetails: "Falta el detalle de cada bounty.",
  lockedAssignment: "Bloqueada hasta completar la asignación anterior.",
  assignmentsDone: (k, n) => `${k} de ${n} asignaciones`,
  stageDetail: (tokens) => `${tokens}, uno por asignación completada en orden`,
  lockedStage: "Bloqueada hasta completar la etapa anterior.",
  notStarted: "Sin empezar",
  inProgress: "En curso",
  completed: "Completada",
  pendingAssignments: "Asignaciones pendientes",
  pendingAssignmentsHint: "Cómo piensas terminar las asignaciones que aún no has completado.",
  planFull: "Todos los bounties (máximo de tokens)",
  planMinimum: "Solo los bounties necesarios para completarlas",
  earnedAtLeast: "Tokens obtenidos hasta ahora (como mínimo)",
  earnedAtMost: "…y como máximo",
  earnedSummary: (x) => `Obtenidos ${x}`,
  toEarnSummary: (x) => `+${x} por obtener`,
  availableSummary: (x) => `${x} aún disponibles`,
  lostSummary: (x) => `${x} perdidos`,
  bonusReceived: (bonus) => `${bonus}: recibido`,
  bonusTokens: "Tokens extra recibidos",
  bonusSummary: (x) => `+${x} de bonus`,

  forecast: "Previsión",
  warnEventsExceed:
    "Los tokens de eventos que has indicado suman más que tu total actual. " +
    "Revisa tus tokens actuales y tu progreso en los eventos.",
  warnUnexplained: (dailyMax) =>
    `Tu total es mayor de lo que explican los bounties diarios (máx. ${dailyMax}/día, contando los de pago) ` +
    "y los eventos indicados. Puede que te hayas olvidado de indicar algún evento.",
  warnPaidBounties: (days) =>
    `Tu total solo es posible si has desbloqueado los bounties diarios de pago como mínimo ${days} ` +
    `${pl(days, "día", "días")} (o si te has olvidado de indicar algún evento).`,
  costNote:
    "Los costes son la combinación de compras más barata dentro de las fechas implicadas, sin contar los CMU " +
    "que ya tuvieras. Con C.O.R.E., los CMU incluidos en la suscripción mensual (una al mes) son gratis, " +
    "ya que la pagas igualmente; solo se cuentan los CMU adicionales, y las suscripciones usadas se indican aparte.",
  daysElapsed: "Días transcurridos",
  daysOf: (e, t) => `${e} de ${t}`,
  daysLeftAfterToday: (n) => `${pl(n, "queda", "quedan")} ${n} ${pl(n, "día", "días")} después de hoy`,
  season: "Temporada",
  notStartedSeason: "Sin empezar",
  daysInTotal: (n) => `${n} días en total`,
  finished: "Terminada",
  eventTokensEarned: "Tokens de eventos obtenidos",
  pastBountyTokens: "Tokens de bounties diarios antes de hoy",
  yourPace: "Tu ritmo",
  perDay: (x) => `${x} / día`,
  paceBounties: (x, approx) => `${approx ? "≈ " : ""}${x} bounties al día`,
  paceMix: (upperDays, upper, lowerDays, lower, paid) =>
    `equivale a ${upperDays} ${pl(upperDays, "día", "días")} de ${upper}${paid ? " (de pago)" : ""} ` +
    `y ${lowerDays} de ${lower}`,
  committedToCome: "Tokens de eventos comprometidos",
  committedHint: "eventos marcados como «Lo haré»",
  projectedTotal: "Total final previsto",
  noMedal: "Sin medalla",

  alreadyUnlocked: "✔ Ya desbloqueada.",
  paceYes: "✔ Llegas con tu ritmo actual y los eventos a los que te has comprometido.",
  paceMaybe: (projection) =>
    `≈ A tu ritmo actual acabas con ${projection}: solo llegas en el mejor caso.`,
  paceNo: (symbol, projection, missing) =>
    `${symbol} A tu ritmo actual acabas con ${projection}; <strong>te faltan ${missing}</strong>.`,
  bountyDaysPrefix: "Solo con bounties diarios llegas",
  bountyDaysIn: (days, n) => `en <strong>${days} ${pl(days, "día", "días")}</strong> con ${n} al día`,
  bountyDaysNever: (n) => `no antes de que acabe la temporada con ${n} al día`,
  planRelaxedEnough: (relaxed, tokens) => `basta con ${relaxed} bounties al día (${tokens} tokens)`,
  planFullDays: (all, days, relaxed, otherDays) =>
    `haz los ${all} bounties <strong>${days} ${pl(days, "día", "días")}</strong>; ` +
    `${pl(otherDays, "el otro día", `los otros ${otherDays} días`)} basta con ${relaxed}`,
  planShort: (all, shortfall) => `incluso con ${all} bounties cada día te faltan ${shortfall} tokens`,
  planPaidDays: (days) =>
    `; desbloqueando los bounties de pago <strong>${days} ${pl(days, "día", "días")}</strong> llegas`,
  planPaidShort: (shortfall) =>
    `; ni desbloqueando los bounties de pago cada día llegas (te faltan ${shortfall} tokens)`,
  bestCase: (text) => ` (en el mejor caso: ${text})`,
  withCommitted: (text) => `Con los eventos a los que te has comprometido, ${text}.`,
  inPersonPrefix: (n, cost) =>
    `Con ${n} bounties al día${cost} y completando todos los eventos en remoto que no hayas descartado,`,
  inPersonImpossible: "no llegas ni asistiendo a todos los eventos presenciales que quedan.",
  inPersonNone: "no necesitas ningún evento presencial.",
  inPersonNeeded: (list) => `tienes que asistir como mínimo a ${list}.`,
  inPersonGroupSome: (count, available, cats) =>
    `<strong>${count} de los ${available}</strong> eventos presenciales que quedan (${cats})`,
  inPersonGroupAll: (count, cats) => `<strong>los ${count}</strong> eventos presenciales que quedan (${cats})`,
  inPersonGroupOnly: (cats) => `<strong>el único</strong> evento presencial que queda (${cats})`,
  inPersonGroupTokens: (tokens) => `, ${tokens} tokens cada uno`,
  and: " y ",
  notDecided: "Sin decidir",

  sourceCode: "Código fuente",
  trademarkDisclaimer:
    "Ingress es una marca de Niantic Spatial. Este sitio no está afiliado a Niantic Spatial ni cuenta con su respaldo.",
  privacyTitle: "Privacidad",
  privacyUpdated: "Última actualización: 1 de noviembre de 2026",
  privacyOwnerTitle: "Quién gestiona este sitio",
  privacyOwner: (owner) =>
    `Este sitio y el dominio grifwl.blue los gestiona ${owner}, agente de Ingress, como proyecto personal ` +
    "sin ánimo de lucro.",
  privacyStoredTitle: "Qué se guarda",
  privacyStored:
    "Tus respuestas en cada página de temporada y el idioma elegido se guardan en tu propio navegador " +
    "(<code>localStorage</code>), para que sigan ahí la próxima vez. Nunca se envían a ninguna parte: todos " +
    "los cálculos se hacen en tu dispositivo. Puedes borrarlas cuando quieras eliminando los datos de este " +
    "sitio en tu navegador.",
  privacyNotCollectedTitle: "Qué no se recoge",
  privacyNotCollected:
    "Sin cookies, sin analíticas ni rastreo, sin publicidad y sin cuentas. " +
    "El sitio no carga recursos de terceros como tipografías o scripts.",
  privacyHostingTitle: "Alojamiento",
  privacyHosting: (policy) =>
    "El sitio lo sirve Cloudflare. Como cualquier alojamiento web, Cloudflare trata los datos técnicos " +
    `necesarios para entregar las páginas, como tu dirección IP (consulta ${policy}). ` +
    "El propietario del sitio no guarda registros de acceso.",
  cloudflarePolicy: "la política de privacidad de Cloudflare",
  privacyLinksTitle: "Enlaces externos",
  privacyLinks: "Los enlaces a ingress.com y a otros sitios llevan a páginas que se rigen por sus propias políticas de privacidad.",
  privacyContactTitle: "Contacto",
  privacyContact: (issue, owner) =>
    `Para dudas o problemas, abre ${issue} o contacta con ${owner}.`,
  githubIssue: "una incidencia en GitHub",
};

const messages: Record<Lang, Messages> = { en, es };

/**
 * Messages of the current language.
 *
 * @returns The message table.
 */
export function m(): Messages {
  return messages[current];
}
