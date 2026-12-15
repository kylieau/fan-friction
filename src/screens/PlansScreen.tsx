import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { DEFAULT_METRO, METROS } from '../config/metros';
import { PinnedHead } from '../components/PinnedHead';
import { SearchButton } from '../components/SearchButton';
import { BookmarkIcon } from '../components/Icons';
import { ListBand } from '../components/ListBand';
import { PLAN_WORDS, PlanRow, planKind, type PlanKind } from '../components/PlanRow';
import { SeasonPlayoffCard } from '../components/SeasonPlayoffCard';
import { useFavoriteRows } from '../components/useFavoriteRows';
import { eventFromGame, favoritesOf, gameEventId, getPersonalLog, nightKey, scoresForNights, subscribePersonalLog, type CrowdEvent, type Plan, type TeamGame } from '../data';
import { timelineGroup } from '../lib/dates';
import { getHomeId, subscribeHome } from '../lib/homeCity';

/** The faves' listings reach 60 days ahead, as Upcoming's do; a plan past that reads from its team's schedule. */
const SPAN_DAYS = 60;
const PLAN_KINDS: PlanKind[] = ['attending', 'watching', 'interested'];

/**
 * Your Plans (Dec 14, 2026; Kylie: "move plans onto You", the duplicate rows on Upcoming gone): a page under You beside
 * Your Stubs, the plans that become stubs once they happen. ‹ You and the title, the home playoff card, a kinds row
 * (All plans · Attending · Watching · Interested, from the old Upcoming filter), then every plan from today on by
 * month, season games included, in build 7.2's plan row. Upcoming keeps the faves and friends' plans.
 */
export function PlansScreen() {
  const log = useSyncExternalStore(subscribePersonalLog, getPersonalLog, getPersonalLog);
  const homeId = useSyncExternalStore(subscribeHome, getHomeId, getHomeId);
  const home = METROS[homeId ?? DEFAULT_METRO.id] ?? DEFAULT_METRO;
  const favorites = useMemo(() => favoritesOf(log), [log]);
  const [kinds, setKinds] = useState<PlanKind[] | null>(null);

  const { rows, today, events: listed, schedules } = useFavoriteRows(favorites, home, SPAN_DAYS, 0);
  const listedById = useMemo(() => new Map(listed.map((e) => [e.id, e])), [listed]);
  // A schedule-only game's start, from the fave's loaded schedule, for plans the catalog window does not hold (Codex, stage 3).
  const startByGame = useMemo(() => new Map(rows.flatMap((row) => (row.link && row.start ? [[row.link.game.eventId ?? gameEventId(row.link.game), row.start] as const] : []))), [rows]);
  // A plan on a game the catalog window does not hold (build 7.3, A1): its event built from the followed team's own
  // schedule, already loaded, so the row reads "vs Opponent · time · room" like any other, with no read of its own. A
  // season or watching-season marker names the team and game; any other far-out game is found across the followed
  // teams' schedules by its event id. A plan on a team she does not follow keeps its stored title.
  const scheduleEventById = useMemo(() => {
    const out = new Map<string, CrowdEvent>();
    for (const plan of log.plans) {
      if (!plan.eventId || out.has(plan.eventId)) continue;
      const marker = plan.season ?? plan.watchSeason;
      const candidates: { teamId: string; games: TeamGame[] | null | undefined }[] = marker ? [{ teamId: marker.teamId, games: schedules.get(marker.teamId) }] : [...schedules.entries()].map(([teamId, games]) => ({ teamId, games }));
      // Two followed teams against each other both list the game: the home team's schedule wins, whatever the order
      // of her favorites, since each schedule tells the time on its own team's clock (Codex, 7.3 group 1 review).
      const matches = candidates.flatMap(({ teamId, games }) => {
        const game = games?.find((g) => (marker ? g.id === marker.gameId : g.eventId === plan.eventId || gameEventId(g) === plan.eventId));
        return game ? [{ teamId, game }] : [];
      });
      const pick = matches.find((m) => m.game.home) ?? matches[0];
      const event = pick ? eventFromGame(pick) : null;
      if (event) out.set(plan.eventId, event);
    }
    return out;
  }, [log.plans, schedules]);
  const farEventById = useMemo(() => new Map([...scheduleEventById].filter(([id]) => !listedById.has(id))), [scheduleEventById, listedById]);
  const plans = useMemo(() => log.plans.filter((plan) => plan.date >= today).sort((a, b) => a.date.localeCompare(b.date) || (planStart(a, listedById, startByGame, farEventById) ?? '99').localeCompare(planStart(b, listedById, startByGame, farEventById) ?? '99') || a.title.localeCompare(b.title)), [log, today, listedById, startByGame, farEventById]);
  const shown = kinds === null ? plans : plans.filter((plan) => kinds.includes(planKind(plan)));

  const [ratings, setRatings] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    let current = true;
    // A quiet Watching Season row shows no tile, so its night is never loaded for a verdict (a season is 162 nights).
    scoresForNights(plans.filter((plan) => !(plan.watchSeason && planKind(plan) === 'watching')).map((plan) => ({ metroId: plan.metroId, date: plan.date }))).then((map) => current && setRatings(map));
    return () => {
      current = false;
    };
  }, [plans]);

  const months: [string, Plan[]][] = [];
  for (const plan of shown) {
    const group = timelineGroup({ sort: plan.date, label: '', precision: 'day' });
    const last = months[months.length - 1];
    if (last && last[0] === group) last[1].push(plan);
    else months.push([group, [plan]]);
  }
  const toggleKind = (kind: PlanKind) => {
    if (kinds === null) return setKinds([kind]);
    const next = kinds.includes(kind) ? kinds.filter((k) => k !== kind) : [...kinds, kind];
    setKinds(next.length === 0 || next.length === PLAN_KINDS.length ? null : next);
  };

  return (
    <div className="screen page plans-page">
      <PinnedHead back={{ to: '/you', label: 'You' }} title="Your Plans" actions={<SearchButton />} />
      <SeasonPlayoffCard log={log} today={today} />
      {plans.length === 0 ? (
        <div className="card plans-band-empty">
          <BookmarkIcon size={16} />
          <span>No upcoming plans. Mark events Attending, Watching, or Interested.</span>
        </div>
      ) : (
        <>
          <div className="pill-row filter-pills plans-kinds" role="group" aria-label="Plan kinds">
            <button type="button" className="filter-chip" aria-pressed={kinds === null} onClick={() => setKinds(null)}>
              All plans
            </button>
            {PLAN_KINDS.map((kind) => (
              <button key={kind} type="button" className="filter-chip" aria-pressed={kinds !== null && kinds.includes(kind)} onClick={() => toggleKind(kind)}>
                {PLAN_WORDS[kind]}
              </button>
            ))}
          </div>
          {months.length === 0 ? (
            <p className="you-fine plans-band-note">No plans of this kind.</p>
          ) : (
            months.map(([group, items]) => (
              <section key={group} className="timeline-group plans-month" aria-label={group}>
                <ListBand label={group} />
                <ul className="log-list plans-band-list">
                  {items.map((plan) => (
                    <li key={plan.id}>
                      <PlanRow plan={plan} event={plan.eventId ? (listedById.get(plan.eventId) ?? farEventById.get(plan.eventId)) : undefined} scheduleEvent={plan.eventId ? scheduleEventById.get(plan.eventId) : undefined} start={planStart(plan, listedById, startByGame, farEventById)} favorites={favorites} rating={ratings.get(nightKey(plan.metroId, plan.date)) ?? null} home={home.id} />
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
}

/** A plan's start time: the listing's when the app holds it, else the fave's schedule game's, else what a hand-typed plan carries. */
function planStart(plan: Plan, listed: ReadonlyMap<string, CrowdEvent>, byGame: ReadonlyMap<string, string>, far: ReadonlyMap<string, CrowdEvent>): string | null {
  const fromEvent = plan.eventId ? (listed.get(plan.eventId)?.start ?? byGame.get(plan.eventId) ?? far.get(plan.eventId)?.start) : null;
  return fromEvent ?? plan.manual?.start ?? null;
}
