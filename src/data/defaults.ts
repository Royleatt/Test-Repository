import { ClubAppState, Player, Venue } from '../types/club';

export const STORAGE_KEY = 'uk_petanque_club_v1';

export const DUMMY_PLAYERS: Player[] = [
  { id: 'p1', name: 'Arthur Pendelton', type: 'member', checkedIn: true, fannyLosses: 1 },
  { id: 'p2', name: 'Maureen Davies', type: 'member', checkedIn: true, fannyLosses: 0 },
  { id: 'p3', name: 'Nigel Hargreaves', type: 'member', checkedIn: true, fannyLosses: 2 },
  { id: 'p4', name: 'Priya Patel', type: 'member', checkedIn: true, fannyLosses: 0 },
  { id: 'p5', name: 'Graham Whitfield', type: 'member', checkedIn: true, fannyLosses: 0 },
  { id: 'p6', name: "Brenda O'Connor", type: 'member', checkedIn: true, fannyLosses: 1 },
  { id: 'p7', name: 'Callum MacLeod', type: 'member', checkedIn: true, fannyLosses: 0 },
  { id: 'p8', name: 'Fiona Tremayne', type: 'member', checkedIn: true, fannyLosses: 0 },
  { id: 'p9', name: 'Trevor Blakey', type: 'member', checkedIn: true, fannyLosses: 3 },
  { id: 'p10', name: 'Sandra Hussain', type: 'member', checkedIn: true, fannyLosses: 0 },
  { id: 'p11', name: 'Keith Pemberton', type: 'member', checkedIn: true, fannyLosses: 0 },
  { id: 'p12', name: 'Jean-Luc Moreau', type: 'member', checkedIn: true, fannyLosses: 0 },
  { id: 'p13', name: 'Valerie Greenwood', type: 'member', checkedIn: true, fannyLosses: 1 },
  { id: 'p14', name: 'Derek Bradshaw', type: 'member', checkedIn: true, fannyLosses: 0 },
  { id: 'p15', name: 'Chloe Whitaker', type: 'guest', checkedIn: true, fannyLosses: 0 },
  { id: 'p16', name: 'Samir Al-Mansoor', type: 'guest', checkedIn: true, fannyLosses: 0 },
];

export const SAMPLE_UK_VENUES: Venue[] = [
  {
    id: 'v1',
    name: 'Cotswold Meadow Terrain',
    town: 'Cheltenham',
    county: 'Gloucestershire',
    type: 'Club',
    pistes: 8,
    gravel: 'Fine Limestone',
    floodlights: true,
    notes: 'Club nights Wed 18:30 & Sun 10:00. Tea hut & parking on site.',
  },
  {
    id: 'v2',
    name: 'The Plough & Boule',
    town: 'Tunbridge Wells',
    county: 'Kent',
    type: 'Pub',
    pistes: 3,
    gravel: 'Pea Shingle',
    floodlights: true,
    notes: 'Floodlit garden pistes behind beer garden. League matches Thu.',
  },
  {
    id: 'v3',
    name: 'Sussex Coast Seafront Pistes',
    town: 'Brighton',
    county: 'East Sussex',
    type: 'Park',
    pistes: 6,
    gravel: 'Compacted Grit',
    floodlights: false,
    notes: 'Open public terrains near promenade. Bring your own boules.',
  },
  {
    id: 'v4',
    name: 'Peak View Pétanque Club',
    town: 'Bakewell',
    county: 'Derbyshire',
    type: 'Club',
    pistes: 10,
    gravel: 'Crushed Granite',
    floodlights: true,
    notes: 'Fast rolling granite surface. Visitors welcome for Sunday Mêlée.',
  },
  {
    id: 'v5',
    name: 'The Hare & Hounds Piste',
    town: 'Norwich',
    county: 'Norfolk',
    type: 'Pub',
    pistes: 2,
    gravel: 'Fine Limestone',
    floodlights: false,
    notes: 'Two sheltered pistes beside the bowling green. Daylight play.',
  },
  {
    id: 'v6',
    name: 'Avon Valley Sports Social',
    town: 'Bath',
    county: 'Somerset',
    type: 'Club',
    pistes: 6,
    gravel: 'Compacted Grit',
    floodlights: true,
    notes: 'Licensed clubhouse bar, floodlit winter evenings.',
  },
  {
    id: 'v7',
    name: 'Surrey Heath Village Piste',
    town: 'Guildford',
    county: 'Surrey',
    type: 'Park',
    pistes: 4,
    gravel: 'Pea Shingle',
    floodlights: false,
    notes: 'Deep shingle surface for high lobbing. Free village car park.',
  },
  {
    id: 'v8',
    name: 'The Red Lion Pétanque Yard',
    town: 'Harrogate',
    county: 'North Yorkshire',
    type: 'Pub',
    pistes: 4,
    gravel: 'Crushed Granite',
    floodlights: true,
    notes: 'Wednesday evening pub league & friendly roll-ups.',
  },
];

export function createDefaultState(): ClubAppState {
  return {
    version: 2,
    clubName: 'Cotswold Pétanque Club',
    players: DUMMY_PLAYERS.map((p) => ({ ...p })),
    session: {
      pisteCount: 4,
      format: 'auto',
      oddRule: 'bye',
      rounds: [],
      activeRoundIndex: 0,
    },
    scoreboard: {
      nameA: 'Red (Home)',
      nameB: 'Blue (Away)',
      scoreA: 0,
      scoreB: 0,
    },
    venues: SAMPLE_UK_VENUES.map((v) => ({ ...v })),
  };
}

export function normalizeState(parsed: unknown): ClubAppState {
  const defaults = createDefaultState();
  if (!parsed || typeof parsed !== 'object') return defaults;
  const obj = parsed as Partial<ClubAppState>;
  if (!Array.isArray(obj.players) || !obj.session) return defaults;

  return {
    version: 2,
    clubName: typeof obj.clubName === 'string' && obj.clubName.trim() ? obj.clubName : defaults.clubName,
    players: obj.players,
    session: { ...defaults.session, ...obj.session },
    scoreboard: obj.scoreboard ? { ...defaults.scoreboard, ...obj.scoreboard } : defaults.scoreboard,
    venues: Array.isArray(obj.venues) ? obj.venues : defaults.venues,
  };
}

export function loadClubState(): ClubAppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return createDefaultState();
  }
}
