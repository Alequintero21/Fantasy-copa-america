import { getPlayerPrice, type PricingTier } from "../lib/pricing";
import { PLAYER_PHOTOS } from "./player-photos";
import type {
  FormationKey,
  LeagueState,
  ManagerTeam,
  MatchFixture,
  Player,
  Position,
  ScoringRule,
  Team,
  TournamentStage,
} from "../types/fantasy";

export const SQUAD_SIZE = 15;
export const STARTERS_SIZE = 11;
export const BENCH_SIZE = 4;

export const SQUAD_POSITION_LIMITS: Record<Position, number> = {
  POR: 2,
  DEF: 5,
  MED: 5,
  DEL: 3,
};

export const MAX_PER_TEAM_BY_STAGE: Record<TournamentStage, number> = {
  grupos: 3,
  cuartos: 5,
  semis: 6,
  final: 8,
};

export const FREE_TRANSFERS_BY_MATCHDAY: Record<number, number | "unlimited"> = {
  1: "unlimited",
  2: 2,
  3: 2,
  4: "unlimited",
  5: 4,
  6: 5,
};

export const STAGE_LABELS: Record<TournamentStage, string> = {
  grupos: "Fase de Grupos",
  cuartos: "Cuartos de Final",
  semis: "Semifinales",
  final: "Final",
};

export const POSITION_LABELS: Record<Position, string> = {
  POR: "Portero",
  DEF: "Defensa",
  MED: "Mediocampista",
  DEL: "Delantero",
};

export const FORMATIONS: Record<FormationKey, Record<Position, number>> = {
  "4-3-3": { POR: 1, DEF: 4, MED: 3, DEL: 3 },
  "4-4-2": { POR: 1, DEF: 4, MED: 4, DEL: 2 },
  "3-5-2": { POR: 1, DEF: 3, MED: 5, DEL: 2 },
  "3-4-3": { POR: 1, DEF: 3, MED: 4, DEL: 3 },
  "4-5-1": { POR: 1, DEF: 4, MED: 5, DEL: 1 },
  "5-3-2": { POR: 1, DEF: 5, MED: 3, DEL: 2 },
  "5-4-1": { POR: 1, DEF: 5, MED: 4, DEL: 1 },
};

export const FORMATION_KEYS = Object.keys(FORMATIONS) as FormationKey[];

export const TEAMS: Record<string, Team> = {
  // Grupo A
  ARG: {
    code: "ARG",
    name: "Argentina",
    group: "A",
    flag: "🇦🇷",
    primaryColor: "#58b4e8",
    secondaryColor: "#f4f4f6",
    apiFootballTeamId: 26,
  },
  PER: {
    code: "PER",
    name: "Perú",
    group: "A",
    flag: "🇵🇪",
    primaryColor: "#f3f4f6",
    secondaryColor: "#dc2626",
    apiFootballTeamId: 30,
  },
  CHI: {
    code: "CHI",
    name: "Chile",
    group: "A",
    flag: "🇨🇱",
    primaryColor: "#dc2626",
    secondaryColor: "#1d4ed8",
    apiFootballTeamId: 2383,
  },
  CAN: {
    code: "CAN",
    name: "Canadá",
    group: "A",
    flag: "🇨🇦",
    primaryColor: "#b91c1c",
    secondaryColor: "#f4f4f6",
    apiFootballTeamId: 5529,
  },

  // Grupo B
  MEX: {
    code: "MEX",
    name: "México",
    group: "B",
    flag: "🇲🇽",
    primaryColor: "#047857",
    secondaryColor: "#b91c1c",
    apiFootballTeamId: 16,
  },
  ECU: {
    code: "ECU",
    name: "Ecuador",
    group: "B",
    flag: "🇪🇨",
    primaryColor: "#eab308",
    secondaryColor: "#1e3a8a",
    apiFootballTeamId: 2382,
  },
  VEN: {
    code: "VEN",
    name: "Venezuela",
    group: "B",
    flag: "🇻🇪",
    primaryColor: "#7f1d1d",
    secondaryColor: "#e6b84c",
    apiFootballTeamId: 2379,
  },
  JAM: {
    code: "JAM",
    name: "Jamaica",
    group: "B",
    flag: "🇯🇲",
    primaryColor: "#facc15",
    secondaryColor: "#15803d",
    apiFootballTeamId: 2385,
  },

  // Grupo C
  USA: {
    code: "USA",
    name: "Estados Unidos",
    group: "C",
    flag: "🇺🇸",
    primaryColor: "#f8fafc",
    secondaryColor: "#1d4ed8",
    apiFootballTeamId: 2384,
  },
  URU: {
    code: "URU",
    name: "Uruguay",
    group: "C",
    flag: "🇺🇾",
    primaryColor: "#38bdf8",
    secondaryColor: "#0f172a",
    apiFootballTeamId: 7,
  },
  PAN: {
    code: "PAN",
    name: "Panamá",
    group: "C",
    flag: "🇵🇦",
    primaryColor: "#dc2626",
    secondaryColor: "#1e40af",
    apiFootballTeamId: 11,
  },
  BOL: {
    code: "BOL",
    name: "Bolivia",
    group: "C",
    flag: "🇧🇴",
    primaryColor: "#15803d",
    secondaryColor: "#facc15",
    apiFootballTeamId: 2381,
  },

  // Grupo D
  BRA: {
    code: "BRA",
    name: "Brasil",
    group: "D",
    flag: "🇧🇷",
    primaryColor: "#facc15",
    secondaryColor: "#15803d",
    apiFootballTeamId: 6,
  },
  COL: {
    code: "COL",
    name: "Colombia",
    group: "D",
    flag: "🇨🇴",
    primaryColor: "#f59e0b",
    secondaryColor: "#1e3a8a",
    apiFootballTeamId: 8,
  },
  PAR: {
    code: "PAR",
    name: "Paraguay",
    group: "D",
    flag: "🇵🇾",
    primaryColor: "#ef4444",
    secondaryColor: "#f8fafc",
    apiFootballTeamId: 2380,
  },
  CRC: {
    code: "CRC",
    name: "Costa Rica",
    group: "D",
    flag: "🇨🇷",
    primaryColor: "#b91c1c",
    secondaryColor: "#1d4ed8",
    apiFootballTeamId: 29,
  },
};

export const SORTED_TEAMS: readonly Team[] = Object.values(TEAMS).toSorted(
  (a, b) => a.name.localeCompare(b.name, "es"),
);

interface SeedPlayerInput {
  id: string;
  name: string;
  shortName: string;
  teamCode: string;
  position: Position;
  tier: PricingTier;
  form: number;
  baselinePoints: number;
  status?: Player["status"];
  apiFootballId?: number;
}

function makePlayer(seed: SeedPlayerInput): Player {
  const photos = PLAYER_PHOTOS[seed.id];
  return {
    id: seed.id,
    name: seed.name,
    shortName: seed.shortName,
    teamCode: seed.teamCode,
    position: seed.position,
    price: getPlayerPrice(seed.id, seed.position, seed.tier),
    status: seed.status ?? "disponible",
    apiFootballId: seed.apiFootballId,
    avatarUrl: photos?.avatar,
    photoUrl: photos?.photo,
    baselinePoints: seed.baselinePoints,
    form: seed.form,
  };
}

const PLAYER_SEEDS: SeedPlayerInput[] = [
  // ======================== GRUPO A ========================
  // ARG (14)
  { id: "emiliano-martinez", name: "Emiliano Martínez", shortName: "E. Martínez", teamCode: "ARG", position: "POR", tier: 1, form: 8.6, baselinePoints: 18, apiFootballId: 19599 },
  { id: "franco-armani", name: "Franco Armani", shortName: "F. Armani", teamCode: "ARG", position: "POR", tier: 4, form: 6.6, baselinePoints: 9, apiFootballId: 2442 },
  { id: "cristian-romero", name: "Cristian Romero", shortName: "C. Romero", teamCode: "ARG", position: "DEF", tier: 1, form: 8.4, baselinePoints: 17, apiFootballId: 30776 },
  { id: "lisandro-martinez", name: "Lisandro Martínez", shortName: "L. Martínez", teamCode: "ARG", position: "DEF", tier: 2, form: 7.9, baselinePoints: 14, apiFootballId: 2467 },
  { id: "nahuel-molina", name: "Nahuel Molina", shortName: "N. Molina", teamCode: "ARG", position: "DEF", tier: 2, form: 7.4, baselinePoints: 12 },
  { id: "nicolas-tagliafico", name: "Nicolás Tagliafico", shortName: "N. Tagliafico", teamCode: "ARG", position: "DEF", tier: 3, form: 7.5, baselinePoints: 13, apiFootballId: 2469 },
  { id: "alexis-mac-allister", name: "Alexis Mac Allister", shortName: "Mac Allister", teamCode: "ARG", position: "MED", tier: 1, form: 8.5, baselinePoints: 19, apiFootballId: 6716 },
  { id: "rodrigo-de-paul", name: "Rodrigo De Paul", shortName: "R. De Paul", teamCode: "ARG", position: "MED", tier: 2, form: 8.0, baselinePoints: 15, apiFootballId: 2472 },
  { id: "enzo-fernandez", name: "Enzo Fernández", shortName: "E. Fernández", teamCode: "ARG", position: "MED", tier: 2, form: 7.8, baselinePoints: 15, apiFootballId: 5996 },
  { id: "angel-di-maria", name: "Ángel Di María", shortName: "Á. Di María", teamCode: "ARG", position: "MED", tier: 1, form: 8.3, baselinePoints: 18, apiFootballId: 266 },
  { id: "giovani-lo-celso", name: "Giovani Lo Celso", shortName: "G. Lo Celso", teamCode: "ARG", position: "MED", tier: 3, form: 7.3, baselinePoints: 12, apiFootballId: 2471 },
  { id: "lionel-messi", name: "Lionel Messi", shortName: "L. Messi", teamCode: "ARG", position: "DEL", tier: 1, form: 9.4, baselinePoints: 26, apiFootballId: 154 },
  { id: "lautaro-martinez", name: "Lautaro Martínez", shortName: "Lautaro M.", teamCode: "ARG", position: "DEL", tier: 1, form: 9.2, baselinePoints: 24, apiFootballId: 217 },
  { id: "julian-alvarez", name: "Julián Álvarez", shortName: "J. Álvarez", teamCode: "ARG", position: "DEL", tier: 2, form: 8.2, baselinePoints: 18, apiFootballId: 6009 },

  // PER (6)
  { id: "pedro-gallese", name: "Pedro Gallese", shortName: "P. Gallese", teamCode: "PER", position: "POR", tier: 3, form: 7.3, baselinePoints: 12 },
  { id: "carlos-zambrano", name: "Carlos Zambrano", shortName: "C. Zambrano", teamCode: "PER", position: "DEF", tier: 4, form: 6.7, baselinePoints: 9 },
  { id: "alexander-callens", name: "Alexander Callens", shortName: "A. Callens", teamCode: "PER", position: "DEF", tier: 4, form: 6.9, baselinePoints: 10 },
  { id: "luis-advincula", name: "Luis Advíncula", shortName: "L. Advíncula", teamCode: "PER", position: "DEF", tier: 3, form: 7.0, baselinePoints: 11 },
  { id: "wilder-cartagena", name: "Wilder Cartagena", shortName: "W. Cartagena", teamCode: "PER", position: "MED", tier: 4, form: 6.8, baselinePoints: 9 },
  { id: "gianluca-lapadula", name: "Gianluca Lapadula", shortName: "G. Lapadula", teamCode: "PER", position: "DEL", tier: 4, form: 6.9, baselinePoints: 11 },

  // CHI (6)
  { id: "claudio-bravo", name: "Claudio Bravo", shortName: "C. Bravo", teamCode: "CHI", position: "POR", tier: 3, form: 7.1, baselinePoints: 11 },
  { id: "gabriel-suazo", name: "Gabriel Suazo", shortName: "G. Suazo", teamCode: "CHI", position: "DEF", tier: 3, form: 7.2, baselinePoints: 11 },
  { id: "mauricio-isla", name: "Mauricio Isla", shortName: "M. Isla", teamCode: "CHI", position: "DEF", tier: 3, form: 6.8, baselinePoints: 9 },
  { id: "diego-valdes", name: "Diego Valdés", shortName: "D. Valdés", teamCode: "CHI", position: "MED", tier: 3, form: 6.9, baselinePoints: 10, status: "duda" },
  { id: "rodrigo-echeverria", name: "Rodrigo Echeverría", shortName: "R. Echeverría", teamCode: "CHI", position: "MED", tier: 4, form: 7.1, baselinePoints: 11 },
  { id: "alexis-sanchez", name: "Alexis Sánchez", shortName: "A. Sánchez", teamCode: "CHI", position: "DEL", tier: 3, form: 7.4, baselinePoints: 14 },

  // CAN (11)
  { id: "maxime-crepeau", name: "Maxime Crépeau", shortName: "M. Crépeau", teamCode: "CAN", position: "POR", tier: 3, form: 7.6, baselinePoints: 14 },
  { id: "dayne-st-clair", name: "Dayne St. Clair", shortName: "D. St. Clair", teamCode: "CAN", position: "POR", tier: 4, form: 6.7, baselinePoints: 9 },
  { id: "alphonso-davies", name: "Alphonso Davies", shortName: "A. Davies", teamCode: "CAN", position: "DEF", tier: 2, form: 7.8, baselinePoints: 15 },
  { id: "alistair-johnston", name: "Alistair Johnston", shortName: "A. Johnston", teamCode: "CAN", position: "DEF", tier: 3, form: 7.2, baselinePoints: 12 },
  { id: "moise-bombito", name: "Moïse Bombito", shortName: "M. Bombito", teamCode: "CAN", position: "DEF", tier: 4, form: 7.1, baselinePoints: 11 },
  { id: "derek-cornelius", name: "Derek Cornelius", shortName: "D. Cornelius", teamCode: "CAN", position: "DEF", tier: 4, form: 7.0, baselinePoints: 10 },
  { id: "stephen-eustaquio", name: "Stephen Eustáquio", shortName: "S. Eustáquio", teamCode: "CAN", position: "MED", tier: 3, form: 7.4, baselinePoints: 12 },
  { id: "tajon-buchanan", name: "Tajon Buchanan", shortName: "T. Buchanan", teamCode: "CAN", position: "MED", tier: 3, form: 7.1, baselinePoints: 11 },
  { id: "ismael-kone", name: "Ismaël Koné", shortName: "I. Koné", teamCode: "CAN", position: "MED", tier: 4, form: 7.0, baselinePoints: 11 },
  { id: "jonathan-david", name: "Jonathan David", shortName: "J. David", teamCode: "CAN", position: "DEL", tier: 3, form: 7.7, baselinePoints: 15 },
  { id: "cyle-larin", name: "Cyle Larin", shortName: "C. Larin", teamCode: "CAN", position: "DEL", tier: 4, form: 7.0, baselinePoints: 11 },

  // ======================== GRUPO B ========================
  // MEX (6)
  { id: "julio-gonzalez", name: "Julio González", shortName: "J. González", teamCode: "MEX", position: "POR", tier: 3, form: 7.1, baselinePoints: 12 },
  { id: "johan-vasquez", name: "Johan Vásquez", shortName: "J. Vásquez", teamCode: "MEX", position: "DEF", tier: 3, form: 7.3, baselinePoints: 12 },
  { id: "gerardo-arteaga", name: "Gerardo Arteaga", shortName: "G. Arteaga", teamCode: "MEX", position: "DEF", tier: 3, form: 7.1, baselinePoints: 11 },
  { id: "luis-romo", name: "Luis Romo", shortName: "L. Romo", teamCode: "MEX", position: "MED", tier: 3, form: 7.2, baselinePoints: 12 },
  { id: "edson-alvarez", name: "Edson Álvarez", shortName: "E. Álvarez", teamCode: "MEX", position: "MED", tier: 3, form: 6.5, baselinePoints: 8, status: "lesionado" },
  { id: "santiago-gimenez", name: "Santiago Giménez", shortName: "S. Giménez", teamCode: "MEX", position: "DEL", tier: 3, form: 7.3, baselinePoints: 13 },

  // ECU (6)
  { id: "alexander-dominguez", name: "Alexander Domínguez", shortName: "A. Domínguez", teamCode: "ECU", position: "POR", tier: 3, form: 7.4, baselinePoints: 13 },
  { id: "piero-hincapie", name: "Piero Hincapié", shortName: "P. Hincapié", teamCode: "ECU", position: "DEF", tier: 2, form: 7.9, baselinePoints: 15 },
  { id: "william-pacho", name: "Willian Pacho", shortName: "W. Pacho", teamCode: "ECU", position: "DEF", tier: 2, form: 7.7, baselinePoints: 14 },
  { id: "moises-caicedo", name: "Moisés Caicedo", shortName: "M. Caicedo", teamCode: "ECU", position: "MED", tier: 2, form: 8.2, baselinePoints: 17 },
  { id: "kendry-paez", name: "Kendry Páez", shortName: "K. Páez", teamCode: "ECU", position: "MED", tier: 3, form: 7.6, baselinePoints: 13 },
  { id: "enner-valencia", name: "Enner Valencia", shortName: "E. Valencia", teamCode: "ECU", position: "DEL", tier: 3, form: 7.4, baselinePoints: 14 },

  // VEN (6)
  { id: "rafael-romo", name: "Rafael Romo", shortName: "R. Romo", teamCode: "VEN", position: "POR", tier: 3, form: 7.8, baselinePoints: 15 },
  { id: "jon-aramburu", name: "Jon Aramburu", shortName: "J. Aramburu", teamCode: "VEN", position: "DEF", tier: 4, form: 7.6, baselinePoints: 14 },
  { id: "nahuel-ferraresi", name: "Nahuel Ferraresi", shortName: "N. Ferraresi", teamCode: "VEN", position: "DEF", tier: 4, form: 7.2, baselinePoints: 12 },
  { id: "yangel-herrera", name: "Yangel Herrera", shortName: "Y. Herrera", teamCode: "VEN", position: "MED", tier: 3, form: 7.5, baselinePoints: 13 },
  { id: "eduard-bello", name: "Eduard Bello", shortName: "E. Bello", teamCode: "VEN", position: "MED", tier: 4, form: 7.4, baselinePoints: 13 },
  { id: "salomon-rondon", name: "Salomón Rondón", shortName: "S. Rondón", teamCode: "VEN", position: "DEL", tier: 3, form: 8.1, baselinePoints: 18 },

  // JAM (6)
  { id: "andre-blake", name: "Andre Blake", shortName: "A. Blake", teamCode: "JAM", position: "POR", tier: 4, form: 6.9, baselinePoints: 10 },
  { id: "ethan-pinnock", name: "Ethan Pinnock", shortName: "E. Pinnock", teamCode: "JAM", position: "DEF", tier: 4, form: 7.0, baselinePoints: 10 },
  { id: "dexter-lembikisa", name: "Dexter Lembikisa", shortName: "D. Lembikisa", teamCode: "JAM", position: "DEF", tier: 4, form: 6.5, baselinePoints: 8 },
  { id: "bobby-reid", name: "Bobby De Cordova-Reid", shortName: "B. Reid", teamCode: "JAM", position: "MED", tier: 4, form: 6.9, baselinePoints: 10 },
  { id: "demarai-gray", name: "Demarai Gray", shortName: "D. Gray", teamCode: "JAM", position: "MED", tier: 4, form: 6.8, baselinePoints: 10 },
  { id: "michail-antonio", name: "Michail Antonio", shortName: "M. Antonio", teamCode: "JAM", position: "DEL", tier: 4, form: 7.0, baselinePoints: 11 },

  // ======================== GRUPO C ========================
  // USA (6)
  { id: "matt-turner", name: "Matt Turner", shortName: "M. Turner", teamCode: "USA", position: "POR", tier: 3, form: 7.1, baselinePoints: 11 },
  { id: "antonee-robinson", name: "Antonee Robinson", shortName: "A. Robinson", teamCode: "USA", position: "DEF", tier: 2, form: 7.5, baselinePoints: 13 },
  { id: "chris-richards", name: "Chris Richards", shortName: "C. Richards", teamCode: "USA", position: "DEF", tier: 3, form: 7.0, baselinePoints: 11 },
  { id: "weston-mckennie", name: "Weston McKennie", shortName: "W. McKennie", teamCode: "USA", position: "MED", tier: 3, form: 7.2, baselinePoints: 12 },
  { id: "christian-pulisic", name: "Christian Pulisic", shortName: "C. Pulisic", teamCode: "USA", position: "MED", tier: 1, form: 8.3, baselinePoints: 18 },
  { id: "folarin-balogun", name: "Folarin Balogun", shortName: "F. Balogun", teamCode: "USA", position: "DEL", tier: 3, form: 7.5, baselinePoints: 14 },

  // URU (12)
  { id: "sergio-rochet", name: "Sergio Rochet", shortName: "S. Rochet", teamCode: "URU", position: "POR", tier: 2, form: 8.0, baselinePoints: 16 },
  { id: "franco-israel", name: "Franco Israel", shortName: "F. Israel", teamCode: "URU", position: "POR", tier: 4, form: 6.7, baselinePoints: 9 },
  { id: "ronald-araujo", name: "Ronald Araújo", shortName: "R. Araújo", teamCode: "URU", position: "DEF", tier: 1, form: 8.1, baselinePoints: 16 },
  { id: "mathias-olivera", name: "Mathías Olivera", shortName: "M. Olivera", teamCode: "URU", position: "DEF", tier: 2, form: 7.9, baselinePoints: 15 },
  { id: "nahitan-nandez", name: "Nahitan Nández", shortName: "N. Nández", teamCode: "URU", position: "DEF", tier: 2, form: 7.6, baselinePoints: 13 },
  { id: "jose-maria-gimenez", name: "José María Giménez", shortName: "J. M. Giménez", teamCode: "URU", position: "DEF", tier: 3, form: 7.5, baselinePoints: 13 },
  { id: "federico-valverde", name: "Federico Valverde", shortName: "F. Valverde", teamCode: "URU", position: "MED", tier: 1, form: 8.7, baselinePoints: 20 },
  { id: "nicolas-de-la-cruz", name: "Nicolás De La Cruz", shortName: "De La Cruz", teamCode: "URU", position: "MED", tier: 2, form: 8.1, baselinePoints: 16 },
  { id: "manuel-ugarte", name: "Manuel Ugarte", shortName: "M. Ugarte", teamCode: "URU", position: "MED", tier: 3, form: 7.7, baselinePoints: 14 },
  { id: "facundo-pellistri", name: "Facundo Pellistri", shortName: "F. Pellistri", teamCode: "URU", position: "MED", tier: 3, form: 7.4, baselinePoints: 13 },
  { id: "darwin-nunez", name: "Darwin Núñez", shortName: "D. Núñez", teamCode: "URU", position: "DEL", tier: 2, form: 8.3, baselinePoints: 18 },
  { id: "luis-suarez", name: "Luis Suárez", shortName: "L. Suárez", teamCode: "URU", position: "DEL", tier: 3, form: 7.6, baselinePoints: 14 },

  // PAN (6)
  { id: "orlando-mosquera", name: "Orlando Mosquera", shortName: "O. Mosquera", teamCode: "PAN", position: "POR", tier: 4, form: 7.0, baselinePoints: 10 },
  { id: "michael-murillo", name: "Michael Murillo", shortName: "M. Murillo", teamCode: "PAN", position: "DEF", tier: 4, form: 7.2, baselinePoints: 12 },
  { id: "jose-cordoba", name: "José Córdoba", shortName: "J. Córdoba", teamCode: "PAN", position: "DEF", tier: 4, form: 6.9, baselinePoints: 10 },
  { id: "adalberto-carrasquilla", name: "Adalberto Carrasquilla", shortName: "Carrasquilla", teamCode: "PAN", position: "MED", tier: 4, form: 7.3, baselinePoints: 12 },
  { id: "edgar-barcenas", name: "Édgar Bárcenas", shortName: "É. Bárcenas", teamCode: "PAN", position: "MED", tier: 4, form: 6.9, baselinePoints: 10 },
  { id: "jose-fajardo", name: "José Fajardo", shortName: "J. Fajardo", teamCode: "PAN", position: "DEL", tier: 4, form: 7.1, baselinePoints: 12 },

  // BOL (6)
  { id: "guillermo-viscarra", name: "Guillermo Viscarra", shortName: "G. Viscarra", teamCode: "BOL", position: "POR", tier: 4, form: 6.5, baselinePoints: 8 },
  { id: "luis-haquin", name: "Luis Haquín", shortName: "L. Haquín", teamCode: "BOL", position: "DEF", tier: 4, form: 6.6, baselinePoints: 8 },
  { id: "roberto-fernandez", name: "Roberto Fernández", shortName: "R. Fernández", teamCode: "BOL", position: "DEF", tier: 4, form: 6.7, baselinePoints: 9 },
  { id: "ramiro-vaca", name: "Ramiro Vaca", shortName: "R. Vaca", teamCode: "BOL", position: "MED", tier: 4, form: 6.8, baselinePoints: 10 },
  { id: "gabriel-villamil", name: "Gabriel Villamíl", shortName: "G. Villamíl", teamCode: "BOL", position: "MED", tier: 4, form: 6.7, baselinePoints: 9 },
  { id: "carmelo-algaranaz", name: "Carmelo Algarañaz", shortName: "Algarañaz", teamCode: "BOL", position: "DEL", tier: 4, form: 6.6, baselinePoints: 9 },

  // ======================== GRUPO D ========================
  // BRA (12)
  { id: "alisson-becker", name: "Alisson Becker", shortName: "Alisson", teamCode: "BRA", position: "POR", tier: 1, form: 7.7, baselinePoints: 15 },
  { id: "bento", name: "Bento Krepski", shortName: "Bento", teamCode: "BRA", position: "POR", tier: 4, form: 6.8, baselinePoints: 10 },
  { id: "marquinhos", name: "Marquinhos", shortName: "Marquinhos", teamCode: "BRA", position: "DEF", tier: 2, form: 7.5, baselinePoints: 13 },
  { id: "eder-militao", name: "Éder Militão", shortName: "É. Militão", teamCode: "BRA", position: "DEF", tier: 2, form: 7.4, baselinePoints: 12 },
  { id: "wendell", name: "Wendell Nascimento", shortName: "Wendell", teamCode: "BRA", position: "DEF", tier: 3, form: 7.1, baselinePoints: 11 },
  { id: "gabriel-magalhaes", name: "Gabriel Magalhães", shortName: "Gabriel M.", teamCode: "BRA", position: "DEF", tier: 3, form: 7.3, baselinePoints: 12 },
  { id: "bruno-guimaraes", name: "Bruno Guimarães", shortName: "B. Guimarães", teamCode: "BRA", position: "MED", tier: 2, form: 7.6, baselinePoints: 14 },
  { id: "lucas-paqueta", name: "Lucas Paquetá", shortName: "L. Paquetá", teamCode: "BRA", position: "MED", tier: 2, form: 7.5, baselinePoints: 14 },
  { id: "joao-gomes", name: "João Gomes", shortName: "J. Gomes", teamCode: "BRA", position: "MED", tier: 3, form: 7.2, baselinePoints: 12 },
  { id: "vinicius-jr", name: "Vinícius Júnior", shortName: "Vinícius Jr", teamCode: "BRA", position: "DEL", tier: 1, form: 8.6, baselinePoints: 21 },
  { id: "rodrygo-goes", name: "Rodrygo Goes", shortName: "Rodrygo", teamCode: "BRA", position: "DEL", tier: 2, form: 7.9, baselinePoints: 16 },
  { id: "raphinha", name: "Raphinha Belloli", shortName: "Raphinha", teamCode: "BRA", position: "DEL", tier: 2, form: 8.1, baselinePoints: 17 },

  // COL (13)
  { id: "camilo-vargas", name: "Camilo Vargas", shortName: "C. Vargas", teamCode: "COL", position: "POR", tier: 2, form: 8.1, baselinePoints: 16 },
  { id: "david-ospina", name: "David Ospina", shortName: "D. Ospina", teamCode: "COL", position: "POR", tier: 4, form: 6.8, baselinePoints: 10 },
  { id: "daniel-munoz", name: "Daniel Muñoz", shortName: "D. Muñoz", teamCode: "COL", position: "DEF", tier: 1, form: 8.8, baselinePoints: 19 },
  { id: "davinson-sanchez", name: "Davinson Sánchez", shortName: "D. Sánchez", teamCode: "COL", position: "DEF", tier: 2, form: 8.0, baselinePoints: 16 },
  { id: "johan-mojica", name: "Johan Mojica", shortName: "J. Mojica", teamCode: "COL", position: "DEF", tier: 3, form: 7.6, baselinePoints: 14 },
  { id: "carlos-cuesta", name: "Carlos Cuesta", shortName: "C. Cuesta", teamCode: "COL", position: "DEF", tier: 3, form: 7.5, baselinePoints: 13 },
  { id: "james-rodriguez", name: "James Rodríguez", shortName: "James R.", teamCode: "COL", position: "MED", tier: 1, form: 9.4, baselinePoints: 24 },
  { id: "richard-rios", name: "Richard Ríos", shortName: "R. Ríos", teamCode: "COL", position: "MED", tier: 3, form: 7.9, baselinePoints: 15 },
  { id: "jefferson-lerma", name: "Jefferson Lerma", shortName: "J. Lerma", teamCode: "COL", position: "MED", tier: 3, form: 7.7, baselinePoints: 14 },
  { id: "jhon-arias", name: "Jhon Arias", shortName: "J. Arias", teamCode: "COL", position: "MED", tier: 3, form: 7.8, baselinePoints: 15 },
  { id: "luis-diaz", name: "Luis Díaz", shortName: "L. Díaz", teamCode: "COL", position: "DEL", tier: 1, form: 8.5, baselinePoints: 20 },
  { id: "jhon-cordoba", name: "Jhon Córdoba", shortName: "J. Córdoba", teamCode: "COL", position: "DEL", tier: 3, form: 7.9, baselinePoints: 16 },
  { id: "rafael-santos-borre", name: "Rafael Santos Borré", shortName: "R. Borré", teamCode: "COL", position: "DEL", tier: 4, form: 7.2, baselinePoints: 12 },

  // PAR (6)
  { id: "rodrigo-morinigo", name: "Rodrigo Morínigo", shortName: "R. Morínigo", teamCode: "PAR", position: "POR", tier: 4, form: 6.7, baselinePoints: 9 },
  { id: "gustavo-gomez", name: "Gustavo Gómez", shortName: "G. Gómez", teamCode: "PAR", position: "DEF", tier: 3, form: 7.0, baselinePoints: 11 },
  { id: "omar-alderete", name: "Omar Alderete", shortName: "O. Alderete", teamCode: "PAR", position: "DEF", tier: 4, form: 7.1, baselinePoints: 11 },
  { id: "julio-enciso", name: "Julio Enciso", shortName: "J. Enciso", teamCode: "PAR", position: "MED", tier: 3, form: 7.5, baselinePoints: 14 },
  { id: "miguel-almiron", name: "Miguel Almirón", shortName: "M. Almirón", teamCode: "PAR", position: "MED", tier: 3, form: 7.1, baselinePoints: 12 },
  { id: "alex-arce", name: "Alex Arce", shortName: "A. Arce", teamCode: "PAR", position: "DEL", tier: 4, form: 6.8, baselinePoints: 10 },

  // CRC (6)
  { id: "patrick-sequeira", name: "Patrick Sequeira", shortName: "P. Sequeira", teamCode: "CRC", position: "POR", tier: 4, form: 7.3, baselinePoints: 13 },
  { id: "francisco-calvo", name: "Francisco Calvo", shortName: "F. Calvo", teamCode: "CRC", position: "DEF", tier: 4, form: 6.9, baselinePoints: 10 },
  { id: "jeyland-mitchell", name: "Jeyland Mitchell", shortName: "J. Mitchell", teamCode: "CRC", position: "DEF", tier: 4, form: 7.0, baselinePoints: 11 },
  { id: "brandon-aguilera", name: "Brandon Aguilera", shortName: "B. Aguilera", teamCode: "CRC", position: "MED", tier: 4, form: 6.7, baselinePoints: 9 },
  { id: "joel-campbell", name: "Joel Campbell", shortName: "J. Campbell", teamCode: "CRC", position: "MED", tier: 4, form: 6.8, baselinePoints: 10 },
  { id: "manfred-ugalde", name: "Manfred Ugalde", shortName: "M. Ugalde", teamCode: "CRC", position: "DEL", tier: 4, form: 6.9, baselinePoints: 11 },
];

export const PLAYERS: Player[] = PLAYER_SEEDS.map(makePlayer);

export const PLAYER_MAP: ReadonlyMap<string, Player> = new Map(
  PLAYERS.map((player) => [player.id, player]),
);

export const INITIAL_FIXTURES: MatchFixture[] = [
  // Jornada 1 - Dia 1 (Grupos A y B)
  {
    id: "j1-arg-can",
    matchday: 1,
    daySlot: 1,
    stage: "grupos",
    homeTeam: "ARG",
    awayTeam: "CAN",
    homeScore: 0,
    awayScore: 0,
    minute: 0,
    kickoffLabel: "Día 1 · 21:00",
    stadium: "Mercedes-Benz Stadium",
    status: "proximo",
    events: [],
    playerStats: {},
  },
  {
    id: "j1-per-chi",
    matchday: 1,
    daySlot: 1,
    stage: "grupos",
    homeTeam: "PER",
    awayTeam: "CHI",
    homeScore: 0,
    awayScore: 0,
    minute: 0,
    kickoffLabel: "Día 1 · 21:00",
    stadium: "AT&T Stadium",
    status: "proximo",
    events: [],
    playerStats: {},
  },
  {
    id: "j1-ecu-ven",
    matchday: 1,
    daySlot: 1,
    stage: "grupos",
    homeTeam: "ECU",
    awayTeam: "VEN",
    homeScore: 0,
    awayScore: 0,
    minute: 0,
    kickoffLabel: "Día 1 · 19:00",
    stadium: "Levi's Stadium",
    status: "proximo",
    events: [],
    playerStats: {},
  },
  {
    id: "j1-mex-jam",
    matchday: 1,
    daySlot: 1,
    stage: "grupos",
    homeTeam: "MEX",
    awayTeam: "JAM",
    homeScore: 0,
    awayScore: 0,
    minute: 0,
    kickoffLabel: "Día 1 · 22:00",
    stadium: "NRG Stadium",
    status: "proximo",
    events: [],
    playerStats: {},
  },

  // Jornada 1 - Dia 2 (Grupos C y D)
  {
    id: "j1-usa-bol",
    matchday: 1,
    daySlot: 2,
    stage: "grupos",
    homeTeam: "USA",
    awayTeam: "BOL",
    homeScore: 0,
    awayScore: 0,
    minute: 0,
    kickoffLabel: "Día 2 · 19:00",
    stadium: "AT&T Stadium",
    status: "proximo",
    events: [],
    playerStats: {},
  },
  {
    id: "j1-uru-pan",
    matchday: 1,
    daySlot: 2,
    stage: "grupos",
    homeTeam: "URU",
    awayTeam: "PAN",
    homeScore: 0,
    awayScore: 0,
    minute: 0,
    kickoffLabel: "Día 2 · 22:00",
    stadium: "Hard Rock Stadium",
    status: "proximo",
    events: [],
    playerStats: {},
  },
  {
    id: "j1-col-par",
    matchday: 1,
    daySlot: 2,
    stage: "grupos",
    homeTeam: "COL",
    awayTeam: "PAR",
    homeScore: 0,
    awayScore: 0,
    minute: 0,
    kickoffLabel: "Día 2 · 19:00",
    stadium: "NRG Stadium",
    status: "proximo",
    events: [],
    playerStats: {},
  },
  {
    id: "j1-bra-crc",
    matchday: 1,
    daySlot: 2,
    stage: "grupos",
    homeTeam: "BRA",
    awayTeam: "CRC",
    homeScore: 0,
    awayScore: 0,
    minute: 0,
    kickoffLabel: "Día 2 · 22:00",
    stadium: "SoFi Stadium",
    status: "proximo",
    events: [],
    playerStats: {},
  },
];

export const SCORING_RULES: ScoringRule[] = [
  { action: "Jugar hasta 59 minutos", points: "+1 pt" },
  { action: "Jugar 60 o más minutos", points: "+2 pts" },
  { action: "Gol de Portero o Defensa (POR / DEF)", points: "+6 pts" },
  { action: "Gol de Mediocampista (MED)", points: "+5 pts" },
  { action: "Gol de Delantero (DEL)", points: "+4 pts" },
  { action: "Extra por gol desde fuera del área", points: "+1 pt" },
  { action: "Asistencia de gol", points: "+3 pts" },
  { action: "Portería a cero (POR / DEF)", points: "+4 pts", note: "Mínimo 60 min y 0 goles recibidos (incluyendo post-roja)" },
  { action: "Cada 3 atajadas (POR)", points: "+1 pt" },
  { action: "Penal atajado (POR)", points: "+5 pts" },
  { action: "Penal ganado", points: "+2 pts" },
  { action: "Cada 3 recuperaciones de balón", points: "+1 pt", note: "Todas las posiciones" },
  { action: "Jugador del Partido (MOTM)", points: "+3 pts" },
  { action: "Capitán de jornada", points: "x2 pts", note: "Editable entre días si el nuevo aún no jugó; el Vicecapitán hereda x2 si el capitán no suma minutos" },
  { action: "Prórroga y tanda de penales", points: "Info", note: "La prórroga puntúa; la tanda de penales (shootout) no otorga puntos ni quita portería a cero" },
  { action: "Cada 2 goles recibidos (POR / DEF)", points: "-1 pt", note: "Sigue contando tras expulsión" },
  { action: "Penal cometido", points: "-1 pt" },
  { action: "Penal errado", points: "-2 pts" },
  { action: "Gol en contra", points: "-2 pts" },
  { action: "Tarjeta amarilla", points: "-1 pt" },
  { action: "Tarjeta roja", points: "-3 pts", note: "Incluye expulsión por doble amarilla (máx. -3 pts)" },
];

function createStarterManagers(): ManagerTeam[] {
  // Plantillas 15/15 validas bajo 100.0M (2 POR, 5 DEF, 5 MED, 3 DEL, max 3 por pais)
  const manager1: ManagerTeam = {
    id: "dt-1",
    managerName: "Alejandro",
    teamName: "PitchQuant XI",
    accentColor: "#e6b84c",
    formation: "4-3-3",
    starterIds: [
      "camilo-vargas", // 5.5 COL POR
      "cristian-romero", // 6.5 ARG DEF
      "ronald-araujo", // 6.5 URU DEF
      "piero-hincapie", // 5.5 ECU DEF
      "jon-aramburu", // 4.5 VEN DEF
      "james-rodriguez", // 9.0 COL MED
      "federico-valverde", // 9.0 URU MED
      "yangel-herrera", // 6.5 VEN MED
      "lionel-messi", // 12.0 ARG DEL
      "darwin-nunez", // 9.5 URU DEL
      "manfred-ugalde", // 6.0 CRC DEL
    ],
    benchIds: [
      "patrick-sequeira", // 4.0 CRC POR
      "omar-alderete", // 4.5 PAR DEF
      "eduard-bello", // 5.0 VEN MED
      "wilder-cartagena", // 5.0 PER MED
    ], // Total = 99.0M
    captainId: "lionel-messi",
    viceCaptainId: "james-rodriguez",
    freeTransfers: 99,
    transfersMadeThisRound: 0,
    transferHitsPoints: 0,
    manualActionLockedAutosubs: false,
    captainSwitchesThisRound: 0,
    chips: {
      wildcardUsedMatchday: null,
      limitlessUsedMatchday: null,
      activeChip: null,
      limitlessSnapshot: null,
    },
    history: [],
    totalBankedPoints: 0,
  };

  const manager2: ManagerTeam = {
    id: "dt-2",
    managerName: "Mateo",
    teamName: "Scaloneta Norte",
    accentColor: "#38bdf8",
    formation: "3-4-3",
    starterIds: [
      "emiliano-martinez", // 6.0 ARG POR
      "daniel-munoz", // 6.5 COL DEF
      "mathias-olivera", // 5.5 URU DEF
      "johan-vasquez", // 5.0 MEX DEF
      "alexis-mac-allister", // 8.5 ARG MED
      "christian-pulisic", // 8.5 USA MED
      "richard-rios", // 6.5 COL MED
      "rodrigo-echeverria", // 5.0 CHI MED
      "vinicius-jr", // 11.5 BRA DEL
      "lautaro-martinez", // 10.5 ARG DEL
      "jonathan-david", // 7.5 CAN DEL
    ],
    benchIds: [
      "andre-blake", // 4.0 JAM POR
      "omar-alderete", // 4.5 PAR DEF
      "michael-murillo", // 4.5 PAN DEF
      "brandon-aguilera", // 5.0 CRC MED
    ], // Total = 99.0M
    captainId: "vinicius-jr",
    viceCaptainId: "lautaro-martinez",
    freeTransfers: 99,
    transfersMadeThisRound: 0,
    transferHitsPoints: 0,
    manualActionLockedAutosubs: false,
    captainSwitchesThisRound: 0,
    chips: {
      wildcardUsedMatchday: null,
      limitlessUsedMatchday: null,
      activeChip: null,
      limitlessSnapshot: null,
    },
    history: [],
    totalBankedPoints: 0,
  };

  const manager3: ManagerTeam = {
    id: "dt-3",
    managerName: "Valentina",
    teamName: "Cafeteros Club",
    accentColor: "#34d399",
    formation: "4-4-2",
    starterIds: [
      "alisson-becker", // 6.0 BRA POR
      "lisandro-martinez", // 5.5 ARG DEF
      "alphonso-davies", // 5.5 CAN DEF
      "antonee-robinson", // 5.5 USA DEF
      "johan-mojica", // 5.0 COL DEF
      "james-rodriguez", // 9.0 COL MED
      "nicolas-de-la-cruz", // 7.5 URU MED
      "bruno-guimaraes", // 7.5 BRA MED
      "yangel-herrera", // 6.5 VEN MED
      "luis-diaz", // 10.0 COL DEL
      "julian-alvarez", // 9.5 ARG DEL
    ],
    benchIds: [
      "guillermo-viscarra", // 4.0 BOL POR
      "luis-haquin", // 4.5 BOL DEF
      "ramiro-vaca", // 5.0 BOL MED
      "manfred-ugalde", // 6.0 CRC DEL
    ], // Total = 97.0M
    captainId: "luis-diaz",
    viceCaptainId: "james-rodriguez",
    freeTransfers: 99,
    transfersMadeThisRound: 0,
    transferHitsPoints: 0,
    manualActionLockedAutosubs: false,
    captainSwitchesThisRound: 0,
    chips: {
      wildcardUsedMatchday: null,
      limitlessUsedMatchday: null,
      activeChip: null,
      limitlessSnapshot: null,
    },
    history: [],
    totalBankedPoints: 0,
  };

  return [manager1, manager2, manager3];
}

export function createDefaultLeagueState(): LeagueState {
  return {
    version: 2,
    leagueName: "Liga Amigos Copa América",
    currentMatchday: 1,
    currentDaySlot: 1,
    stage: "grupos",
    liveMode: "replay",
    allowOutsideBoxBonus: true,
    includeBots: false,
    tournamentCompleted: false,
    includeThirdPlace: true,
    managers: createStarterManagers(),
    fixtures: structuredClone(INITIAL_FIXTURES),
    updatedAt: new Date().toISOString(),
  };
}
