# Ingress Season Token Checker

**Languages:** English · [Español](README.es.md)

A web page that forecasts which Ingress season medal you will reach, and
what it takes to reach the next one. It runs at
[season.grifwl.blue](https://season.grifwl.blue), with one page per season
(for example [`/cygnus`](https://season.grifwl.blue/cygnus)).
[`/current`](https://season.grifwl.blue/current) always opens the season
in progress.

## What it does

You enter:

- your current season tokens and how many daily bounties you did today;
- for every token source (First Saturdays, Shard Storms, Dispatch campaigns,
  global campaigns…), whether you already got its tokens, your progress, and
  whether you plan to take part in what is left.

The page then:

1. subtracts the event tokens you already earned from your total, to find
   how many tokens came from daily bounties;
2. turns that into your average pace per day;
3. projects your final total if you keep that pace and do the events you
   committed to;
4. for each medal tier you have not reached yet, tells you whether your pace
   is enough. If it is not, it tells you on how many days you need to do every
   daily bounty, and which in-person events you would need to attend.

Daily bounties can include paid ones, unlocked with CMU (the in-game
currency). Forecasts show the relaxed, maximum free and maximum paid rates,
and the cheapest cost in CMU and euros of any paid days, with and without a
C.O.R.E. subscription. If your total is only possible with paid bounties,
the page tells you on how many days you must have unlocked them.

Some token sources are only partially documented (for example a campaign
whose bounty breakdown is unpublished). The engine handles every uncertain
figure as a `[min, max]` range, so results show the worst and best cases.
They get narrower as the series config is refined.

Your answers are only stored in your own browser (`localStorage`); see the
[privacy page](https://season.grifwl.blue/privacy).

The interface is available in English (default) and Spanish. It follows the
browser's language and can be switched from the header.

## Adding a new series

Everything specific to a season lives in one config file:

1. Copy `src/series/cygnus.ts` to `src/series/<name>.ts` and update:
   - dates and medal thresholds (any number of tiers);
   - daily bounty rewards (`dailyBounties`): how many are free
     (`freeCount`) and the prices of the paid ones (`unlockPricing`: unlock
     packs in CMU, CMU store packages and the C.O.R.E. subscription). Prices
     live in each series config so later changes never alter past series.
     Set `paidProvisional` while the paid bounties are unconfirmed (they
     only can be once the season starts): the page then shows a notice;
   - the events and their token rewards. There are three kinds:
     - `fixed`: all-or-nothing, e.g. a First Saturday check-in. Set
       `tokensGrantedLater` when the tokens arrive some time after the
       event: agents can then mark that they attended, and the forecast
       counts those tokens as still to come until they are received;
     - `campaign`: Dispatch campaigns with a known assignment structure.
       Assignments can be *detailed* (bounties + reward + required count) or
       *opaque* (only the total is known; the page flags them as missing
       per-bounty details). Set `steps: "assignments"` on a detailed entry
       to make it a stage whose tokens come from completing its
       assignments (one entry per assignment) rather than from bounties;
     - `open`: only the maximum is known; agents enter what they earned.

   Any event can also declare a `bonus`: an extra reward granted to only
   some agents (e.g. a leaderboard bonus). The forecast never counts on it;
   once the event is over, agents can declare whether they received it and,
   while its amount is unknown, how many tokens it granted. Set its
   `tokens` once the amount is announced so agents only tick "received".
   Texts shown to users (names, notes, labels) can be a plain string or a
   `{ en, es }` translation map.
2. Register it in `src/series/index.ts`.
3. Run `npm test`. It checks every config for consistency.

The series is then served at `/<id>`.

## Versioning

Releases use calendar versioning, `vYYYY.S.P`:

- `YYYY.S` is the newest season the site offers: its year and its
  number within that year (normally the quarter), e.g. `2026.4` for
  Cygnus;
- `P` is the patch number, starting at 0 and increased by every later
  release of that season.

Adding a new season bumps `YYYY.S` and resets `P` to 0.

## Development

Requires Node.js 20 or later.

```sh
npm install
npm run dev      # local dev server
npm test         # unit tests
npm run build    # type-check and build into dist/
```

## Deployment

The site is a static build served by a Cloudflare Worker with static assets
(see `wrangler.jsonc`). It is bound to the custom domain
`season.grifwl.blue`.

```sh
npx wrangler login   # once
npm run deploy
```

## Project structure

```
src/
  series/      season configs and their types
  engine/      forecasting logic (no DOM; reusable, e.g. by a bot)
  ui/          page rendering, translations, formatting and storage
  main.ts      router
tests/         unit tests of the engine and configs
```
