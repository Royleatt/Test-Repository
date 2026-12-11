export type PlayerType = 'member' | 'guest';

export interface Player {
  id: string;
  name: string;
  type: PlayerType;
  checkedIn: boolean;
  fannyLosses: number;
}

export type PairingFormat = 'auto' | 'doubles' | 'triples';
export type OddRule = 'bye' | '3v2';

export interface Match {
  piste: number;
  teamA: string[];
  teamB: string[];
  scoreA: number;
  scoreB: number;
  repeatTeammates: number;
}

export interface Round {
  roundNumber: number;
  matches: Match[];
  byes: string[];
}

export interface SessionState {
  pisteCount: number;
  format: PairingFormat;
  oddRule: OddRule;
  rounds: Round[];
  activeRoundIndex: number;
}

export interface ScoreboardState {
  nameA: string;
  nameB: string;
  scoreA: number;
  scoreB: number;
}

export type VenueType = 'Club' | 'Pub' | 'Park';
export type GravelType =
  | 'Fine Limestone'
  | 'Crushed Granite'
  | 'Pea Shingle'
  | 'Compacted Grit';

export interface Venue {
  id: string;
  name: string;
  town: string;
  county: string;
  type: VenueType;
  pistes: number;
  gravel: GravelType;
  floodlights: boolean;
  notes: string;
}

export interface ClubAppState {
  version: number;
  clubName: string;
  players: Player[];
  session: SessionState;
  scoreboard: ScoreboardState;
  venues: Venue[];
}

export interface MatchPlan {
  valid: boolean;
  reason?: string;
  playingCount?: number;
  byeCount?: number;
  doubles?: number;
  triples?: number;
  threeVsTwo?: number;
  pistesUsed?: number;
}

export interface PlayerStanding {
  id: string;
  name: string;
  type: PlayerType;
  played: number;
  wins: number;
  pf: number;
  pa: number;
  diff: number;
  sessionFannies: number;
}
