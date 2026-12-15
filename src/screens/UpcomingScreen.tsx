import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { DEFAULT_METRO, METROS } from '../config/metros';
import { SearchButton } from '../components/SearchButton';
import { PeopleIcon } from '../components/Icons';
import { ListBand } from '../components/ListBand';
import { FollowRow, LeadIcon, readPath } from '../components/FollowRow';
import { planIcon, planKind, type PlanKind } from '../components/PlanRow';
import { SeasonPlayoffCard } from '../components/SeasonPlayoffCard';
import { useFavoriteRows, type ScheduleRow } from '../components/useFavoriteRows';
import { useArtistGenres } from '../components/useArtistGenres';
import { CheckRow, FAVORITE_KINDS, FilterButton, FilterChips, FilterSheet, SheetHeading, favoriteSub, prunePicked, readPicked, toggleIn, writePicked, type Picked } from '../components/FilterSheet';
import { favPath } from './FavoritesScreen';
import { EditFavoritesSheet } from '../components/EditFavoritesSheet';
import { favoriteName } from '../components/FavoriteBadge';
import { friendStubState } from '../components/FeedRow';
import {
  favoriteDisplayName,
  favoriteKey,
  favoritesOf,
  followingFeedWithStatus,
  getAccount,
  getPersonalLog,
  isFurtherOut,
  isFurtherOutRoom,
  isOutsideGame,
  gameEventId,
  nightKey,
  scoresForNights,
  subscribeAccount,
  subscribePersonalLog,
  type CrowdEvent,
  type Favorite,
  type FeedItem,
} from '../data';
import { addDays, clockTime, shortLocalDate, timelineGroup } from '../lib/dates';
import { listTitle } from '../lib/eventTitle';
import { ACTIVITY_WORDS, feedKind } from '../lib/activity';
import { favoriteTypeKey } from '../map/typeIcons';
import { getHomeId, subscribeHome } from '../lib/homeCity';
import { datePath, eventPath } from '../lib/view';
import { useEdgeFade } from '../lib/useEdgeFade';
import { useLongPress } from '../lib/useLongPress';
import { StubFromFaveMenu, rowEvent } from '../components/StubFromFaveMenu';
import { SetupNudge } from '../components/Onboarding';

/** Both lines of time reach 60 days each way (the notes' Q4 horizon; the past, Kylie, Oct 17). */
const SPAN_DAYS = 60;

type DatePreset = 'all' | '7' | '30' | 'month' | 'custom';

/**
 * The Upcoming filter (build 7, §3.3; mock 12). Session only, like Following's picks were, so it resets when the app
 * closes. Its Show rows and plan kinds left with the plans (Dec 14, 2026); the kinds row is on Your Plans now.
 */
interface UpcomingFilter {
  dates: { preset: DatePreset; from?: string; to?: string };
}

const DEFAULT_FILTER: UpcomingFilter = { dates: { preset: 'all' } };
const FILTER_KEY = 'fan-friction:upcoming-filter';
const FAVES_KEY = 'fan-friction:following-faves-filter';

function readFilter(): UpcomingFilter {
  try {
    const raw = sessionStorage.getItem(FILTER_KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<UpcomingFilter> | null) : null;
    if (!saved || typeof saved !== 'object') return DEFAULT_FILTER;
    // Stored JSON is checked piece by piece (Codex, stage 3): a bad piece falls back, and one of the two Show rows stays on.
    const presets: DatePreset[] = ['all', '7', '30', 'month', 'custom'];
    const dates = saved.dates && typeof saved.dates === 'object' && presets.includes(saved.dates.preset) ? saved.dates : DEFAULT_FILTER.dates;
    return { dates };
  } catch {
    return DEFAULT_FILTER;
  }
}

/**
 * Upcoming (build 7, §3.3; Kylie, Oct 21, 2026: "faves should just be renamed to upcoming"; mocks 08–15; build 7.1,
 * M22 and items 1, 11, 16): what you follow, future only. Your plans moved to You's Your Plans page (Dec 14, 2026; Kylie:
 * "keep faves on the main tab and then move plans onto You"), so the tab is the sticky YOUR FAVES band over the followed
 * teams, artists and venues by month, with friends' upcoming plans in the same dated list as "Friends · {name}
 * Attending" rows (or a line under the fave's row for the same event). A fave's game that is also a plan carries the
 * plan's small mark. The home playoff card stays on top so a season playoff game still asks from the tab. Nothing from
 * before today shows. The filter button sits beside search; its sheet is Dates and Faves. Rows carry no log buttons
 * (Kylie, Oct 22): they open the event page.
 */
export function UpcomingScreen() {
  const chipRow = useEdgeFade();
  const log = useSyncExternalStore(subscribePersonalLog, getPersonalLog, getPersonalLog);
  const account = useSyncExternalStore(subscribeAccount, getAccount, getAccount);
  const homeId = useSyncExternalStore(subscribeHome, getHomeId, getHomeId);
  const home = METROS[homeId ?? DEFAULT_METRO.id] ?? DEFAULT_METRO;
  const favorites = useMemo(() => favoritesOf(log), [log]);
  const genres = useArtistGenres(favorites);
  const [sheet, setSheet] = useState(false);
  const [editingFaves, setEditingFaves] = useState(false);
  // The faves row held down, and where it sat (build 7.2, Stub From Your Faves, mock C).
  const [pressed, setPressed] = useState<{ row: ScheduleRow; rect: DOMRect } | null>(null);
  const [filter, setFilterState] = useState<UpcomingFilter>(readFilter);
  const setFilter = (next: UpcomingFilter) => {
    setFilterState(next);
    try {
      sessionStorage.setItem(FILTER_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
  };
  const [favPicked, setFavPickedState] = useState<Picked>(() => readPicked(FAVES_KEY));
  const setFavPicked = (next: Picked) => {
    setFavPickedState(next);
    writePicked(FAVES_KEY, next);
  };
  const favKeys = favorites.map(favoriteKey);
  const favFilter = useMemo(() => prunePicked(favPicked, favKeys), [favPicked, favKeys.join('|')]);

  // Future only (M22): no past rows, so nothing to reach by scrolling up and no Today pill.
  const { rows, today, events: listed } = useFavoriteRows(favorites, home, SPAN_DAYS, 0);
  const listedById = useMemo(() => new Map(listed.map((e) => [e.id, e])), [listed]);
  // Your plans from today on, only for the plan marks on the faves rows (the list itself is Your Plans, under You).
  const plans = useMemo(() => log.plans.filter((plan) => plan.date >= today), [log, today]);

  // Friends' upcoming plans (M22, item 1): what the feed already returns for approved followees, Interested included;
  // the privacy level is applied inside that read, exactly as Activity's was.
  // The feed already keeps a plan from its own city's today on, so no second cutoff by home's date here (Codex, stage 3).
  const [friendPlans, setFriendPlans] = useState<FeedItem[]>([]);
  const [friendsNote, setFriendsNote] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    setFriendsNote(null);
    if (!account) {
      setFriendPlans([]);
      return;
    }
    followingFeedWithStatus(300)
      .then((result) => {
        if (!current) return;
        setFriendPlans(result.items.filter((line) => line.kind === 'planning'));
        if (result.plansFailed) setFriendsNote("Couldn't load your friends' plans. Try again later.");
      })
      .catch(() => {
        if (!current) return;
        setFriendPlans([]);
        setFriendsNote("Couldn't load your friends' plans. Try again later.");
      });
    return () => {
      current = false;
    };
  }, [account?.id]);

  // The date range the filter asks for; "All upcoming" is no range at all, so the past stays above the line.
  const range = useMemo(() => dateRange(filter.dates, today), [filter.dates, today]);
  const inRange = (date: string) => !range || (date >= range.from && (!range.to || date <= range.to));

  const shownRows = rows.filter((row) => inRange(row.date) && (favFilter === null || favFilter.has(favoriteKey(row.fav))));

  const [ratings, setRatings] = useState<Map<string, number>>(new Map());
  useEffect(() => {
    let current = true;
    scoresForNights([
      ...shownRows.flatMap((row) => (row.metroId ? [{ metroId: row.metroId, date: row.date }] : [])),
      ...friendPlans.flatMap((line) => (line.metroId ? [{ metroId: line.metroId, date: line.date }] : [])),
    ]).then((map) => current && setRatings(map));
    return () => {
      current = false;
    };
  }, [rows, friendPlans, filter, favFilter]);

  // What the filter button counts and the chip row names: one chip per thing picked.
  const chips: { key: string; label: string }[] = [];
  if (filter.dates.preset !== 'all') chips.push({ key: 'dates', label: dateLabel(filter.dates) });
  if (favFilter !== null) for (const key of favFilter) {
    const fav = favorites.find((f) => favoriteKey(f) === key);
    if (fav) chips.push({ key: `fav:${key}`, label: favoriteDisplayName(fav) });
  }
  const drop = (key: string) => {
    if (key === 'dates') setFilter({ ...filter, dates: { preset: 'all' } });
    else if (key.startsWith('fav:')) setFavPicked(toggleIn(favFilter, key.slice(4), favKeys));
  };
  const clear = () => {
    setFilter(DEFAULT_FILTER);
    setFavPicked(null);
  };

  // Which fave rows are also plans (item 16, option A): by the event's id, or the schedule game's.
  const planByEvent = useMemo(() => new Map(plans.filter((p) => p.eventId).map((p) => [p.eventId as string, p])), [plans]);
  const rowEventId = (row: ScheduleRow) => row.event?.id ?? (row.link ? (row.link.game.eventId ?? gameEventId(row.link.game)) : undefined);

  // Friends' plans on the same event as a fave's row become its quiet line; the rest are rows of their own (M22).
  const friendsByEvent = new Map<string, FeedItem[]>();
  const friendRows: FeedItem[][] = [];
  const rowEventIds = new Set(shownRows.map(rowEventId).filter(Boolean) as string[]);
  const byKey = new Map<string, FeedItem[]>();
  for (const line of friendPlans) {
    const key = line.eventId ?? `${line.metroId ?? ''}|${line.date}|${line.title.toLowerCase()}`;
    byKey.set(key, [...(byKey.get(key) ?? []), line]);
  }
  for (const [key, lines] of byKey) {
    if (rowEventIds.has(key)) friendsByEvent.set(key, lines);
    else friendRows.push(lines);
  }

  const faveRating = (row: ScheduleRow) => (row.metroId && !(row.event && isFurtherOut(row.event)) ? (ratings.get(nightKey(row.metroId, row.date)) ?? null) : null);
  const pressedEvent = pressed ? rowEvent(pressed.row) : null;
  const pressedPlan = pressed ? planByEvent.get(rowEventId(pressed.row) ?? '') : undefined;
  const pressedMark = pressedPlan ? planIcon(planKind(pressedPlan)) : null;
  type Dated = { key: string; date: string; start: string | null; node: ReactNode };
  const faveItems: Dated[] = shownRows.map((row) => {
        const id = rowEventId(row);
        const plan = id ? planByEvent.get(id) : undefined;
        return {
          key: row.key,
          date: row.date,
          start: row.start,
          node: (
            <FaveRow
              row={row}
              rating={faveRating(row)}
              home={home.id}
              mark={plan ? planIcon(planKind(plan)) : null}
              line={id && friendsByEvent.has(id) ? friendsLineText(friendsByEvent.get(id)!) : null}
              onPress={rowEvent(row) ? (rect) => setPressed({ row, rect }) : undefined}
            />
          ),
        };
      });
  const friendItems: Dated[] = friendRows.filter((lines) => inRange(lines[0].date)).map((lines) => {
        const line = lines[0];
        const event = line.eventId ? listedById.get(line.eventId) : undefined;
        return {
          key: `friends:${line.eventId ?? `${line.metroId}|${line.date}|${line.title}`}`,
          date: line.date,
          start: event?.start ?? null,
          node: <FriendRow lines={lines} event={event} rating={line.metroId ? (ratings.get(nightKey(line.metroId, line.date)) ?? null) : null} home={home.id} />,
        };
      });
  const dated = [...faveItems, ...friendItems].sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '99').localeCompare(b.start ?? '99'));
  const months: [string, Dated[]][] = [];
  for (const item of dated) {
    const group = timelineGroup({ sort: item.date, label: '', precision: 'day' });
    const last = months[months.length - 1];
    if (last && last[0] === group) last[1].push(item);
    else months.push([group, [item]]);
  }

  // The YOUR FAVES band pins at the top of the scroll area once the box is gone, with the month band under it
  // (mock 30): the month bands' sticky offset is the band's measured height, watched for changes.
  const scroller = useRef<HTMLDivElement>(null);
  const favesBand = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scroller.current;
    const band = favesBand.current;
    if (!el || !band) return;
    const apply = () => el.style.setProperty('--faves-band-h', `${Math.round(band.getBoundingClientRect().height)}px`);
    apply();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(apply);
    watch.observe(band);
    return () => watch.disconnect();
  });

  return (
    <div className="screen page timeline-page">
      <div className="you-header">
        <h1 className="page-title">Upcoming</h1>
        <span className="header-actions">
          <FilterButton count={chips.length} open={sheet} onClick={() => setSheet(true)} label="Filter Upcoming" />
          <SearchButton />
        </span>
      </div>
      <FilterChips chips={chips} onDrop={drop} onClear={clear} scrollRef={chipRow} />
      {dated.length === 0 && chips.length > 0 ? (
        <div className="card empty-card following-empty">
          <div className="card-title">Nothing matches this filter in the next {SPAN_DAYS} days.</div>
          <button type="button" className="following-empty-link" onClick={clear}>
            Show everything <span aria-hidden>›</span>
          </button>
        </div>
      ) : (
        <div className="timeline-body">
          <div ref={scroller} className="timeline-scroll upcoming-scroll" aria-label="Upcoming">
            <SeasonPlayoffCard log={log} today={today} />
            {favorites.length === 0 && (
              <div className="card empty-card following-empty upcoming-add-fave">
                <div className="card-title">No Faves yet</div>
                <p className="following-empty-sub">Follow a team, artist, or venue to see their games and shows here.</p>
                <button type="button" className="following-empty-button" onClick={() => setEditingFaves(true)}>
                  Add a Fave
                </button>
              </div>
            )}
            {/* Resume Setup (build 7.2, F3): on the empty Upcoming while steps were skipped, behind the setup gate. Judged by
                what this tab shows, since plans left it (Codex, Dec 14 review). */}
            {favorites.length === 0 && friendItems.length === 0 && <SetupNudge />}
            {/* The Today line is gone (build 7.2, R5b, builder's lean; Kylie, A4: "i dont think we need the today line above
                your faves"): the date tiles say when, and the YOUR FAVES band carries the swipe-outside-the-box zone (R5f). */}
            {friendsNote && (
              <p className="you-fine" role="status">
                {friendsNote}
              </p>
            )}
            {/* Friends' rows stand on their own: the dated list shows with no Faves at all when friends have plans (Codex, stage 3). */}
            {(favorites.length > 0 || friendItems.length > 0) && (
              <section className="upcoming-faves" aria-label="Your Faves">
                <div ref={favesBand} className="upcoming-faves-band">
                  <ListBand as="h2" label="Your Faves" />
                </div>
                {months.length === 0 ? (
                  <div className="card empty-card">
                    <div className="card-title">Nothing from your Faves in the next {SPAN_DAYS} days.</div>
                  </div>
                ) : (
                  months.map(([group, items]) => (
                    <section key={group} className="timeline-group upcoming-month" aria-label={group}>
                      <ListBand label={group} />
                      <ul className="log-list">
                        {items.map((item) => (
                          <li key={item.key}>{item.node}</li>
                        ))}
                      </ul>
                    </section>
                  ))
                )}
              </section>
            )}
          </div>
        </div>
      )}
      {sheet && (
        <UpcomingFilterSheet
          filter={filter}
          onFilter={setFilter}
          favorites={favorites}
          genres={genres}
          favPicked={favFilter}
          onFavPicked={setFavPicked}
          today={today}
          onReset={clear}
          onClose={() => setSheet(false)}
          onManage={() => {
            setSheet(false);
            setEditingFaves(true);
          }}
        />
      )}
      {editingFaves && <EditFavoritesSheet onClose={() => setEditingFaves(false)} />}
      {pressed && pressedEvent && (
        <StubFromFaveMenu
          row={pressed.row}
          event={pressedEvent}
          rect={pressed.rect}
          to={faveRowPath(pressed.row, home.id)}
          lifted={<FaveRow row={pressed.row} rating={faveRating(pressed.row)} home={home.id} mark={pressedMark} />}
          onClose={() => setPressed(null)}
        />
      )}
    </div>
  );
}

/**
 * "Friends · Sam R. Attending", "Friends · Sam R., Jo Attending · Priya Watching" (M22): the people by status, in the
 * ladder's order, the status words Title Case (Activity's sentences lowercase theirs; this is a label).
 */
function friendsLineText(lines: readonly FeedItem[]): string {
  const order: PlanKind[] = ['attending', 'watching', 'interested'];
  const parts = order.flatMap((kind) => {
    const names = lines.filter((line) => feedKind(line) === kind).map((line) => line.friend.displayName ?? line.friend.handle ?? 'Someone');
    return names.length ? [`${names.join(', ')} ${ACTIVITY_WORDS[kind]}`] : [];
  });
  return `Friends · ${parts.join(' · ')}`;
}

/** A friend's plan with no fave row of its own (M22): the Friends line leads, then the event, its time and venue. */
function FriendRow({ lines, event, rating, home }: { lines: readonly FeedItem[]; event?: CrowdEvent; rating: number | null; home: string }) {
  const line = lines[0];
  const to = line.eventId && line.metroId ? eventPath(line.eventId, line.metroId) : line.metroId ? datePath(line.date, line.metroId) : undefined;
  // A friend's schedule-only game at a building outside the covered cities carries no verdict, as your own plan would
  // (Codex, stage 3); a further-out room's tile is plain.
  const outside = isOutsideGame(line.eventId, line.metroId, line.venue);
  const noRead = outside || !line.metroId || isFurtherOutRoom(line.metroId, line.venue);
  const city = line.metroId && line.metroId !== home ? METROS[line.metroId]?.name : null;
  const text = friendsLineText(lines);
  return (
    <FollowRow
      date={line.date}
      lead={{ icon: <PeopleIcon size={13} />, text }}
      title={event ? listTitle(event) : line.title}
      facts={[event?.start ? clockTime(event.start) : null, line.venue, city].filter(Boolean).join(' · ')}
      to={to}
      state={friendStubState(line.eventId, { title: line.title, date: line.date, venue: line.venue, metroId: line.metroId })}
      rating={noRead ? null : rating}
      readTo={noRead ? null : readPath(line.date, line.metroId, line.eventId)}
      away={outside ? 'Away' : undefined}
      cityCode={line.metroId && line.metroId !== home ? METROS[line.metroId]?.code : null}
      spoken={`${text}, ${event ? listTitle(event) : line.title}, ${shortLocalDate(line.date)}`}
    />
  );
}

/** A Fave's row: the icon and display name lead (a link to its page), the title from its side, time and venue; a plan mark and a friends line when they apply. */
/** Where a faves row's words open: the event page, a schedule game's page, else the date page. */
function faveRowPath(row: ScheduleRow, home: string): string {
  return row.event ? eventPath(row.event.id, row.event.metroId) : row.link ? eventPath(row.link.game.eventId ?? gameEventId(row.link.game), row.metroId ?? home) : datePath(row.date, row.metroId ?? home);
}

function FaveRow({ row, rating, home, mark, line, onPress }: { row: ScheduleRow; rating: number | null; home: string; mark?: ReactNode; line?: string | null; /** Press and hold (build 7.2, Stub From Your Faves); none on the lifted copy. */ onPress?: (rect: DOMRect) => void }) {
  const to = faveRowPath(row, home);
  const press = useLongPress((rect) => onPress?.(rect), Boolean(onPress));
  return (
    <FollowRow
      press={press}
      date={row.date}
      lead={{ icon: <LeadIcon typeKey={favoriteTypeKey(row.fav)} />, text: favoriteDisplayName(row.fav), to: favPath(row.fav), label: favoriteName(row.fav) }}
      title={row.title}
      facts={row.facts}
      to={to}
      state={row.link ? { game: row.link } : undefined}
      rating={rating}
      // A further-out event's tile is plain, with no tap (Kylie, Oct 20, 2026).
      readTo={row.away || (row.event && isFurtherOut(row.event)) ? null : readPath(row.date, row.metroId, row.event?.id)}
      away={row.noRead}
      cityCode={row.metroId && row.metroId !== home ? METROS[row.metroId]?.code : null}
      mark={mark}
      line={line}
      spoken={`${favoriteName(row.fav)}, ${row.title}, ${shortLocalDate(row.date)}${mark ? ', in your plans' : ''}`}
    />
  );
}

function dateRange(dates: UpcomingFilter['dates'], today: string): { from: string; to?: string } | null {
  switch (dates.preset) {
    case 'all':
      return null;
    case '7':
      return { from: today, to: addDays(today, 7) };
    case '30':
      return { from: today, to: addDays(today, 30) };
    case 'month':
      return { from: today, to: `${today.slice(0, 7)}-31` };
    case 'custom':
      return { from: dates.from || today, to: dates.to || undefined };
  }
}

function dateLabel(dates: UpcomingFilter['dates']): string {
  switch (dates.preset) {
    case '7':
      return 'Next 7 days';
    case '30':
      return 'Next 30 days';
    case 'month':
      return 'This month';
    case 'custom':
      return [dates.from && shortLocalDate(dates.from), dates.to && shortLocalDate(dates.to)].filter(Boolean).join(' – ') || 'Dates';
    default:
      return 'All upcoming';
  }
}

/** The Filter upcoming sheet (mock 12, Lean): Dates first, the Faves checklist, Manage faves ›. Changes apply as tapped. */
function UpcomingFilterSheet({
  filter,
  onFilter,
  favorites,
  genres,
  favPicked,
  onFavPicked,
  today,
  onReset,
  onClose,
  onManage,
}: {
  filter: UpcomingFilter;
  onFilter: (next: UpcomingFilter) => void;
  favorites: readonly Favorite[];
  genres: ReadonlyMap<string, string>;
  favPicked: Picked;
  onFavPicked: (next: Picked) => void;
  today: string;
  onReset: () => void;
  onClose: () => void;
  onManage: () => void;
}) {
  const keys = favorites.map(favoriteKey);
  const presets: { id: DatePreset; label: string }[] = [
    { id: 'all', label: 'All upcoming' },
    { id: '7', label: 'Next 7 days' },
    { id: '30', label: 'Next 30 days' },
    { id: 'month', label: 'This month' },
  ];
  const shownCount = favPicked === null ? favorites.length : [...favPicked].filter((k) => keys.includes(k)).length;
  return (
    <FilterSheet title="Filter Upcoming" onReset={onReset} onClose={onClose}>
      <SheetHeading>Dates</SheetHeading>
      <div className="filter-dates">
        <label className="seat-field">
          <span className="seat-field-label">From</span>
          <input
            type="date"
            className="account-input"
            value={filter.dates.preset === 'custom' ? (filter.dates.from ?? '') : ''}
            placeholder="Today"
            onChange={(ev) => onFilter({ ...filter, dates: { preset: 'custom', from: ev.target.value || today, to: filter.dates.preset === 'custom' ? filter.dates.to : undefined } })}
          />
        </label>
        <label className="seat-field">
          <span className="seat-field-label">To</span>
          <input
            type="date"
            className="account-input"
            value={filter.dates.preset === 'custom' ? (filter.dates.to ?? '') : ''}
            placeholder="Any"
            onChange={(ev) => onFilter({ ...filter, dates: { preset: 'custom', from: filter.dates.preset === 'custom' ? filter.dates.from : today, to: ev.target.value || undefined } })}
          />
        </label>
      </div>
      <div className="pill-row filter-pills" role="group" aria-label="Date presets">
        {presets.map((p) => (
          <button key={p.id} type="button" className="filter-chip" aria-pressed={filter.dates.preset === p.id} onClick={() => onFilter({ ...filter, dates: { preset: p.id } })}>
            {p.label}
          </button>
        ))}
      </div>

      {favorites.length > 0 && (
        <>
          <SheetHeading>Faves</SheetHeading>
          <ul className="log-list card sheet-list">
            <CheckRow on={favPicked === null} title="All Faves" sub={favPicked === null ? `All ${favorites.length} on Upcoming` : `${shownCount} of ${favorites.length} on Upcoming`} onToggle={() => onFavPicked(null)} />
          </ul>
          {FAVORITE_KINDS.map(({ kind, label }) => {
            const list = favorites.filter((f) => f.kind === kind).sort((a, b) => favoriteDisplayName(a).localeCompare(favoriteDisplayName(b)));
            if (list.length === 0) return null;
            return (
              <section key={kind} className="you-block" aria-label={label}>
                <SheetHeading>
                  {label} · {list.length}
                </SheetHeading>
                <ul className="log-list card sheet-list">
                  {list.map((fav) => {
                    const key = favoriteKey(fav);
                    return <CheckRow key={key} on={favPicked === null || favPicked.has(key)} title={favoriteDisplayName(fav)} sub={favoriteSub(fav, genres)} onToggle={() => onFavPicked(toggleIn(favPicked, key, keys))} />;
                  })}
                </ul>
              </section>
            );
          })}
        </>
      )}
      {/* Opens the Edit favorites sheet directly (the mock's note said Profile & Settings; superseded). */}
      <button type="button" className="filter-sheet-link link-button" onClick={onManage}>
        Manage faves <span aria-hidden>›</span>
      </button>
    </FilterSheet>
  );
}
