export type Position = "POR" | "DEF" | "MED" | "DEL";

export type TournamentStage = "grupos" | "cuartos" | "semis" | "final";

export type FormationKey =
  | "4-3-3"
  | "4-4-2"
  | "3-5-2"
  | "3-4-3"
  | "4-5-1"
  | "5-3-2"
  | "5-4-1";

export type PlayerStatus = "disponible" | "duda" | "lesionado" | "suspendido";

export type ChipType = "wildcard" | "limitless";

export type LiveMode = "replay" | "api-football" | "manual";

export type MatchStatus = "proximo" | "en_vivo" | "suspendido" | "pospuesto" | "finalizado";

export interface Team {
  code: string;
  name: string;
  group: "A" | "B" | "C" | "D";
  flag: string;
  primaryColor: string;
  secondaryColor: string;
  apiFootballTeamId: number;
}

export interface Player {
  id: string;
  name: string;
  shortName: string;
  teamCode: string;
  position: Position;
  price: number;
  status: PlayerStatus;
  apiFootballId?: number;
  avatarUrl?: string;
  photoUrl?: string;
  baselinePoints: number;
  form: number;
}

export interface PlayerMatchStats {
  playerId: string;
  fixtureId: string;
  minutes: number;
  goals: number;
  goalsOutsideBox: number;
  assists: number;
  cleanSheet: boolean;
  saves: number;
  penaltiesSaved: number;
  penaltiesWon: number;
  penaltiesConceded: number;
  penaltiesMissed: number;
  ballRecoveries: number;
  goalsConceded: number;
  goalsConcededAfterRed: number;
  ownGoals: number;
  yellowCards: number;
  redCard: number;
  isMotm: boolean;
  rating?: number;
}

export type MatchEventType =
  | "goal"
  | "assist"
  | "yellow"
  | "red"
  | "sub"
  | "penalty_saved"
  | "penalty_missed"
  | "own_goal";

export interface MatchEvent {
  id: string;
  minute: number;
  type: MatchEventType;
  teamCode: string;
  playerId: string;
  detail?: string;
  outsideBox?: boolean;
}

export interface MatchFixture {
  id: string;
  apiFootballFixtureId?: number;
  matchday: number;
  daySlot: number;
  stage: TournamentStage;
  homeTeam: string;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  minute: number;
  kickoffLabel: string;
  stadium: string;
  status: MatchStatus;
  isThirdPlace?: boolean;
  wentToExtraTime?: boolean;
  penaltyShootout?: { home: number; away: number } | null;
  motmLockedByOverride?: boolean;
  events: MatchEvent[];
  playerStats: Record<string, PlayerMatchStats>;
}

export interface LimitlessSnapshot {
  starterIds: string[];
  benchIds: string[];
  captainId: string | null;
  formation: FormationKey;
}

export interface ManagerChipState {
  wildcardUsedMatchday: number | null;
  limitlessUsedMatchday: number | null;
  activeChip: ChipType | null;
  limitlessSnapshot?: LimitlessSnapshot | null;
}

export interface ManagerRoundHistory {
  matchday: number;
  points: number;
  hitPoints: number;
  netPoints: number;
  chipUsed: ChipType | null;
}

export interface ManagerTeam {
  id: string;
  managerName: string;
  teamName: string;
  pin?: string;
  hasPin?: boolean;
  accentColor: string;
  formation: FormationKey;
  starterIds: string[];
  benchIds: string[];
  captainId: string | null;
  viceCaptainId?: string | null;
  freeTransfers: number;
  transfersMadeThisRound: number;
  transferHitsPoints: number;
  manualActionLockedAutosubs: boolean;
  captainSwitchesThisRound: number;
  chips: ManagerChipState;
  history: ManagerRoundHistory[];
  totalBankedPoints: number;
}

export interface LeagueState {
  version: 2;
  leagueName: string;
  currentMatchday: number;
  currentDaySlot: number;
  stage: TournamentStage;
  liveMode: LiveMode;
  allowOutsideBoxBonus: boolean;
  includeBots: boolean;
  tournamentCompleted?: boolean;
  includeThirdPlace?: boolean;
  managers: ManagerTeam[];
  fixtures: MatchFixture[];
  updatedAt: string;
}

export interface ScoringRule {
  action: string;
  points: string;
  note?: string;
}

export interface SyncMeta {
  mode: LiveMode;
  lastSyncedAt: string | null;
  replayRunning: boolean;
  apiKeyConfigured: boolean;
  apiQuotaRemaining: number | null;
  message: string;
}

export type DomesticFormSource = "sofascore" | "api-football" | "referencia";

export type DomesticFormLabel =
  | "Élite"
  | "En racha"
  | "Sólida"
  | "Regular"
  | "Baja"
  | "Sin datos";

export interface DomesticMatchRating {
  opponent: string;
  rating: number;
  result?: "G" | "E" | "P";
}

export interface DomesticFormData {
  playerId: string;
  clubName: string;
  leagueName: string;
  seasonRating: number;
  recentAvgRating: number;
  stars: number; // 0..5 en pasos de 0.5
  label: DomesticFormLabel;
  lastMatches: DomesticMatchRating[];
  source: DomesticFormSource;
  sourceUrl?: string;
  updatedAt: string;
}
