import { useEffect, useMemo, useState } from 'react';
import { TicketIcon } from './Icons';
import { answerSeasonPlayoff, getTeamSchedule, seasonPlanEventId, seasonPlayoffGames, TEAMS, type getPersonalLog, type TeamGame } from '../data';
import { shortLocalDate } from '../lib/dates';

/**
 * The home playoff card (build 7.1, item 15; 20-r2): the earliest unanswered home playoff game across every season
 * ticket that is on, with Add as Attending and Not this one. Shown on Your Plans, and on Upcoming above Your Faves so a
 * playoff game that needs an answer is still seen from the tab (Dec 14, 2026: plans moved to You).
 */
export function SeasonPlayoffCard({ log, today }: { log: ReturnType<typeof getPersonalLog>; today: string }) {
  const seasonTeamIds = (log.seasonTickets ?? []).filter((t) => t.on).map((t) => t.teamId).join(',');
  const [seasonSchedules, setSeasonSchedules] = useState<Map<string, TeamGame[]>>(new Map());
  useEffect(() => {
    let current = true;
    const ids = seasonTeamIds ? seasonTeamIds.split(',') : [];
    Promise.all(ids.map(async (teamId) => [teamId, (await getTeamSchedule(teamId)) ?? []] as const)).then((pairs) => current && setSeasonSchedules(new Map(pairs)));
    return () => {
      current = false;
    };
  }, [seasonTeamIds]);
  // The earliest unanswered home playoff game across every season team (Codex, steps 9–10: it took the first team's).
  const playoff = useMemo(() => {
    const open: { teamId: string; game: TeamGame }[] = [];
    for (const ticket of log.seasonTickets ?? []) {
      if (!ticket.on) continue;
      for (const g of seasonPlayoffGames(seasonSchedules.get(ticket.teamId) ?? [])) {
        if (g.date >= today && !(ticket.declined ?? []).includes(g.id) && !log.plans.some((plan) => plan.eventId === seasonPlanEventId(g))) open.push({ teamId: ticket.teamId, game: g });
      }
    }
    open.sort((a, b) => (a.game.date + (a.game.start ?? '99')).localeCompare(b.game.date + (b.game.start ?? '99')));
    return open[0] ?? null;
  }, [log, seasonSchedules, today]);
  if (!playoff) return null;
  return (
    <section className="card playoff-card" aria-label="Home playoff game set">
      <span className="follow-lead playoff-lead">
        <TicketIcon size={13} />
        <span className="follow-lead-text">Season Tickets · Playoffs</span>
      </span>
      <h2 className="playoff-title">Home Playoff Game Set</h2>
      <p className="playoff-sub">{[`${playoff.game.opponent} at ${TEAMS[playoff.teamId]?.shortName ?? playoff.teamId}`, [playoff.game.stakes?.round, playoff.game.stakes?.game ? `Game ${playoff.game.stakes.game}` : null].filter(Boolean).join(' '), shortLocalDate(playoff.game.date)].filter(Boolean).join(' · ')}</p>
      <div className="playoff-actions">
        <button type="button" className="gold-button small" onClick={() => answerSeasonPlayoff(playoff.teamId, playoff.game, true)}>
          Add as Attending
        </button>
        <button type="button" className="season-outline-button" onClick={() => answerSeasonPlayoff(playoff.teamId, playoff.game, false)}>
          Not this one
        </button>
      </div>
      <p className="you-fine playoff-note">Seat prefilled from your default; no price (playoffs are billed apart).</p>
    </section>
  );
}
