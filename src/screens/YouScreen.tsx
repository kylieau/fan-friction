import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DEFAULT_METRO, METROS } from '../config/metros';
import { SearchButton } from '../components/SearchButton';
import { AccountBlock } from '../components/AccountBlock';
import { StubRow } from '../components/StubRows';
import { favoriteName } from '../components/FavoriteBadge';
import { TypeIcon } from '../components/TypeIcon';
import { useArtistGenres } from '../components/useArtistGenres';
import { favoriteTypeKey } from '../map/typeIcons';
import { teamSportLabel, titleCaseLabel } from '../lib/eventTitle';
import { CalendarIcon, ChevronDown, GlobeIcon, HomeIcon, ListIcon, LockMark, PeopleIcon, StarIcon } from '../components/Icons';
import {
  entriesInYear,
  entryMatches,
  favoriteDisplayName,
  favoriteKey,
  favoritesOf,
  getAccount,
  getMyProfile,
  getPersonalLog,
  getSaveWarning,
  nightsOf,
  ratingForEntry,
  scoresForNights,
  subscribeAccount,
  subscribePersonalLog,
  todayIn,
  yearsOf,
  yearStatPool,
  yourEntries,
  TEAMS,
  type Favorite,
} from '../data';
import { favPath } from './FavoritesScreen';
import { clearOpenedFromMap } from '../lib/mapReturn';
import { getHomeId, subscribeHome } from '../lib/homeCity';
import { EditFavoritesSheet } from '../components/EditFavoritesSheet';
import { levelFor } from './SettingsPrivacyScreen';

/**
 * You (build 7, §3.6; Kylie, Oct 21–22, 2026; mocks 27–37): your personal record only, top to bottom. A compact header
 * (the avatar opens Profile & Settings, the name, home city, who sees your profile); the Flighty-style year card (the
 * fixed big number and four auto-picked stats, no money) with Recap › and Ranks › in its footer and Your year › on its
 * head; a four-stub preview with a plain "See all ›"; the Your Plans row to its page (Dec 14, 2026: plans moved here
 * from Upcoming); the Faves row. Brand-new: the card at 0 with a nudge to the "+", no preview, the Faves empty state
 * (Locked). Signed out: the sign-in card on top (Locked).
 */
export function YouScreen() {
  const log = useSyncExternalStore(subscribePersonalLog, getPersonalLog, getPersonalLog);
  const warning = useSyncExternalStore(subscribePersonalLog, getSaveWarning, getSaveWarning);
  const account = useSyncExternalStore(subscribeAccount, getAccount, getAccount);
  const homeId = useSyncExternalStore(subscribeHome, getHomeId, getHomeId);
  const home = METROS[homeId ?? DEFAULT_METRO.id] ?? DEFAULT_METRO;
  const today = todayIn(home);
  const entries = useMemo(() => yourEntries(log), [log]);
  const favorites = useMemo(() => favoritesOf(log), [log]);
  useEffect(() => {
    clearOpenedFromMap();
  }, []);
  const [ratings, setRatings] = useState<Map<string, number>>(new Map());
  // True once the stubs' dates have loaded (their results with them): the record tile waits for it, so a part-loaded
  // record never reads as final (Codex, group 20 review).
  const [resultsReady, setResultsReady] = useState(false);
  const navigate = useNavigate();
  const [editingFaves, setEditingFaves] = useState(false);
  const [visibility, setVisibility] = useState<'anyone' | 'friends' | 'private'>('private');
  useEffect(() => {
    let current = true;
    if (!account) {
      setVisibility('private');
      return;
    }
    getMyProfile().then((profile) => current && setVisibility(levelFor(profile?.visibility)));
    return () => {
      current = false;
    };
  }, [account?.id]);

  useEffect(() => {
    let current = true;
    scoresForNights(nightsOf(entries)).then((map) => {
      if (!current) return;
      setRatings(map);
      setResultsReady(true);
    });
    return () => {
      current = false;
    };
  }, [entries]);

  // The year card's year: this one by default, any year with stubs, or all time.
  const thisYear = today.slice(0, 4);
  const years = useMemo(() => yearsOf(entries, thisYear), [entries, thisYear]);
  const [year, setYear] = useState<string>(thisYear);
  const inYear = useMemo(() => entriesInYear(entries, year === 'All time' ? 'all' : year), [entries, year]);
  const attended = inYear.filter((e) => !e.watched).length;
  const watched = inYear.length - attended;
  // Recomputed once the dates' scores land (`ratings`): the Hours and Record tiles read the results cache, which the
  // same load fills, so a cold open showed neither until the next visit (measured, group 20).
  const stats = useMemo(() => yearStatPool(inYear, year === 'All time' ? 'all' : year, entries, { resultsReady }).slice(0, 4), [inYear, year, entries, ratings, resultsReady]);

  // Attending and Watching are plans; Interested counts beside them (build 7.1, item 5).
  const plans = useMemo(() => log.plans.filter((plan) => plan.date >= today && !plan.interested).sort((a, b) => a.date.localeCompare(b.date)), [log, today]);
  const interestedCount = useMemo(() => log.plans.filter((plan) => plan.date >= today && plan.interested).length, [log, today]);
  const newest = useMemo(() => [...entries].sort((a, b) => b.when.sort.localeCompare(a.when.sort)).slice(0, 4), [entries]);
  // Faves by most seen, then name (the same order the favorites section and sheet use).
  const seen = useMemo(() => new Map(favorites.map((fav) => [favoriteKey(fav), entries.filter((entry) => entryMatches(entry, fav)).length])), [favorites, entries]);
  const faves = useMemo(() => [...favorites].sort((a, b) => (seen.get(favoriteKey(b)) ?? 0) - (seen.get(favoriteKey(a)) ?? 0) || favoriteDisplayName(a).localeCompare(favoriteDisplayName(b))), [favorites, seen]);

  const who = visibility === 'anyone' ? 'Public profile' : visibility === 'friends' ? 'Friends only' : 'Private profile';

  return (
    <div className="screen page you-page">
      <div className="you-header">
        {/* The avatar is the only door to Profile & Settings (build 6, item 8; Kylie, Oct 21: "I don't think it's that unusual"). */}
        <button type="button" className="you-avatar-btn" aria-label="Profile & Settings" onClick={() => navigate('/you/settings')}>
          <span className="avatar" aria-hidden>
            {(account?.displayName ?? account?.email ?? 'Y').slice(0, 1).toUpperCase()}
          </span>
          <span className="avatar-chevron" aria-hidden>
            <ChevronDown />
          </span>
        </button>
        <div className="you-who">
          <h1 className="page-title">{account?.displayName ?? 'You'}</h1>
          <span className="you-line">
            <HomeIcon /> {home.name}
          </span>
          <span className="you-line">
            {visibility === 'anyone' ? <GlobeIcon size={14} /> : visibility === 'friends' ? <PeopleIcon size={14} /> : <LockMark size={14} />} {account ? who : 'Not signed in'}
          </span>
        </div>
        <SearchButton className="you-search" />
      </div>
      {editingFaves && <EditFavoritesSheet onClose={() => setEditingFaves(false)} />}

      {/* Signed out: the sign-in card on top (Locked, Kylie, 2026-10-22); the account section is in Profile & Settings too. */}
      {!account && <AccountBlock />}
      {warning && (
        <p className="you-fine" role="status">
          {warning}
        </p>
      )}

      {/* 3–4. The year card. */}
      <section className="you-block" aria-label="Your Year">
        <div className="you-heading-row year-head">
          <label className="year-pick">
            <select className="year-select" value={year} aria-label="Year" onChange={(ev) => setYear(ev.target.value)}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
              {entries.length > 0 && <option value="All time">All time</option>}
            </select>
            <span className="you-heading year-word" aria-hidden>
              {year} <ChevronDown />
            </span>
          </label>
          <Link to={`/you/year?year=${encodeURIComponent(year)}`} className="heading-link">
            Your Year ›
          </Link>
        </div>
        <div className="card year-card">
          <div className="year-hero">
            <span className="year-big">{attended}</span>
            <span className="year-hero-words">
              {attended === 1 ? 'event attended' : 'events attended'}
              {watched > 0 && <span className="year-hero-sub"> · {watched} watched</span>}
            </span>
          </div>
          {inYear.length === 0 ? (
            <p className="you-fine year-nudge">{entries.length === 0 ? 'Nothing logged yet. Tap + to log your first event.' : `Nothing logged in ${year} yet. Tap + to log one.`}</p>
          ) : (
            <div className="year-stats">
              {stats.map((stat) => (
                <div key={stat.key} className="year-stat">
                  <span className="year-stat-num">{stat.value}</span>
                  <span className="year-stat-label">{stat.label}</span>
                  {stat.sub && <span className="year-stat-sub">{stat.sub}</span>}
                </div>
              ))}
            </div>
          )}
          <div className="year-foot">
            <Link to={`/you/recap?year=${encodeURIComponent(year)}`} className="year-foot-link">
              <StarIcon /> Recap ›
            </Link>
            <Link to={`/you/ranks?year=${encodeURIComponent(year)}`} className="year-foot-link">
              <ListIcon /> Ranks ›
            </Link>
          </div>
        </div>
      </section>

      {/* 5. The newest four stubs; the page has the rest. Hidden until the first stub (Locked). */}
      {newest.length > 0 && (
        <section className="you-block" aria-labelledby="stubs-heading">
          <h2 id="stubs-heading" className="you-heading heading-link-row">
            Your Stubs
            <Link to="/you/stubs" className="heading-link">
              See all ›
            </Link>
          </h2>
          <ul className="log-list card">
            {newest.map((entry) => (
              <li key={entry.id}>
                <StubRow entry={entry} rating={ratingForEntry(entry, ratings)} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Your Plans, right under Your Stubs (Dec 14, 2026: plans moved off Upcoming): one row to the Your Plans page,
          shown at zero too so the page's empty line is reachable once the last plan settles (Codex, Dec 14 review). */}
      <Link to="/you/plans" className="card you-upcoming-row">
        <CalendarIcon />
        {/* A count line, not a heading (build 7.1, item 5): "Your Plans · 2 upcoming · 1 interested"; one plan keeps its name. */}
        <span className="you-upcoming-words">
          <strong>Your Plans</strong>
          {/* One plan keeps its name only when nothing else has to fit on the line (Codex, stage 3): with an Interested count beside it the title would push the count off the end. */}
          {plans.length === 1 && interestedCount === 0 && ` · ${plans[0].title} · ${new Date(`${plans[0].date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' })}`}
          {plans.length === 1 && interestedCount > 0 && ' · 1 upcoming'}
          {plans.length > 1 && ` · ${plans.length} upcoming`}
          {interestedCount > 0 && ` · ${interestedCount} interested`}
        </span>
        <span className="add-record-chev" aria-hidden>
          ›
        </span>
      </Link>

      {/* 6. Faves, most seen first, "Seen N" each; Edit › opens the favorites editor. */}
      <section className="you-block" aria-labelledby="faves-heading">
        <h2 id="faves-heading" className="you-heading heading-link-row">
          <span className="you-heading-words">
            <StarIcon /> Faves
          </span>
          {faves.length > 0 && (
            <button type="button" className="heading-link link-button" onClick={() => setEditingFaves(true)}>
              Edit ›
            </button>
          )}
        </h2>
        {faves.length === 0 ? (
          <div className="card faves-empty">
            <p>Follow teams and artists to see them here</p>
            <button type="button" className="heading-link link-button" onClick={() => setEditingFaves(true)}>
              Find faves ›
            </button>
          </div>
        ) : (
          <FavesStrip faves={faves} />
        )}
      </section>
    </div>
  );
}

/** How many Faves the tiles show before "See all N ›" (M26, e3: the top six). */
const FAVE_TILES = 6;

/**
 * The Faves tiles (build 7.1, M26, e3; Kylie, Oct 23, 2026): a white card like the Stubs card holding light #D6E8FA
 * tiles with a 1px #005A9C border, 60pt tall, two across with 6pt gaps; each tile the type icon and the name, then the
 * sport (or genre, or kind) on one line each, cut with "…". Most seen first, the top six, then "See all N ›" to the
 * Teams & Artists page. No "Seen N" line (the builder's call: the same rule as the Edit Favorites sheet, M19).
 */
function FavesStrip({ faves }: { faves: Favorite[] }) {
  const genres = useArtistGenres(faves);
  const shown = faves.slice(0, FAVE_TILES);
  return (
    <div className="card faves-card">
      <ul className="faves-tiles" aria-label="Faves">
        {shown.map((fav) => {
          const { name, sub } = tileWords(fav, genres.get(favoriteKey(fav)));
          return (
            <li key={favoriteKey(fav)}>
              <Link to={favPath(fav)} className="faves-tile" aria-label={favoriteName(fav)}>
                <span className="faves-tile-name">
                  <TypeIcon typeKey={favoriteTypeKey(fav)} size={14} className="faves-tile-icon" />
                  <span className="faves-tile-text">{name}</span>
                </span>
                <span className="faves-tile-sub">{sub}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      {faves.length > FAVE_TILES && (
        <Link to="/you/settings?page=faves" className="heading-link faves-see-all">
          See all {faves.length} ›
        </Link>
      )}
    </div>
  );
}

/** A tile's two lines: a school program reads "UCLA" over "Men's Basketball", a pro team "LA Dodgers" over "Baseball". */
function tileWords(fav: Favorite, genre?: string): { name: string; sub: string } {
  const team = fav.teamId ? TEAMS[fav.teamId] : undefined;
  if (team) {
    const label = teamSportLabel(team);
    const long = favoriteDisplayName(fav);
    if (label && long.endsWith(` ${label.words}`)) return { name: long.slice(0, -label.words.length - 1), sub: label.words };
    return { name: long, sub: label?.words ?? titleCaseLabel(team.sport) };
  }
  return { name: favoriteDisplayName(fav), sub: fav.kind === 'artist' ? genre || 'Artist' : fav.kind === 'venue' ? 'Venue' : fav.kind === 'team' ? 'Team' : 'Festival' };
}

