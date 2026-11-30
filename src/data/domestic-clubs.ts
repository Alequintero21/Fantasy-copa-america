import type { DomesticMatchRating } from "../types/fantasy";

export interface DomesticClubSeed {
  clubName: string;
  leagueName: string;
  sofascoreId?: number;
  seasonRating: number;
  lastMatches: ReadonlyArray<DomesticMatchRating>;
}

const LEAGUE_OPPONENTS: Readonly<Record<string, readonly string[]>> = {
  "Premier League": ["ARS", "CHE", "MCI", "NEW", "TOT", "LIV", "WHU", "BHA"],
  LaLiga: ["FCB", "ATM", "ATH", "RSO", "VIL", "SEV", "BET", "GIR"],
  "Serie A": ["INT", "MIL", "JUV", "NAP", "ROM", "LAZ", "ATA", "BOL"],
  Bundesliga: ["BAY", "DOR", "LEV", "RBL", "STU", "FRA", "WOL", "FRE"],
  "Ligue 1": ["PSG", "MON", "LIL", "MAR", "LYO", "NIC", "LEN", "REN"],
  MLS: ["LAFC", "CLB", "CIN", "ORL", "NYC", "SEA", "ATL", "PHI"],
  "Liga MX": ["AME", "MTY", "TIG", "CAZ", "TOL", "PUM", "GDL", "PAC"],
  "Liga Profesional": ["RIV", "BOC", "RAC", "TAL", "VEL", "HUR", "SL", "EST"],
  Brasileirão: ["FLA", "PAL", "BOT", "CAM", "INT", "GRE", "SPFC", "BAH"],
  "Liga BetPlay": ["ATL", "MIL", "JUN", "TOL", "AME", "CAL", "DIM", "SFE"],
  "Premier League Rusa": ["ZEN", "KRA", "DIN", "CSK", "LOK", "ROS", "RUB", "AKH"],
  Eredivisie: ["PSV", "FEY", "AJA", "AZ", "TWE", "UTR", "NEC", "GOA"],
  "Championship": ["LEE", "BUR", "SHU", "SUN", "MID", "WBA", "COV", "NOR"],
  "Liga Portugal": ["BEN", "SPO", "POR", "BRA", "VIT", "FAM", "MOR", "EST"],
  "Jupiler Pro League": ["BRU", "AND", "USG", "GEN", "ANT", "GNT", "MEC", "STR"],
  "Süper Lig": ["GAL", "FEN", "BES", "TRA", "BAS", "KAS", "SAM", "EYU"],
  "Liga Saudi": ["HIL", "NAS", "ITT", "AHL", "QAD", "SHA", "ETT", "TAA"],
  "Liga 1 Perú": ["UNI", "ALI", "CRI", "MEL", "CIE", "GAR", "ADT", "CUS"],
  "Primera Chile": ["COL", "UCH", "UCAT", "COQ", "PAL", "EVE", "IQU", "AUD"],
  "LigaPro Ecuador": ["IDV", "LDU", "BSC", "AUC", "CAT", "EME", "MAC", "ORC"],
  "División Profesional": ["BOL", "STR", "ALW", "AUR", "BLO", "ORI", "NAC", "GVJ"],
  "Primera Uruguay": ["PEN", "NAC", "DEF", "BOS", "DAN", "WAN", "LIV", "RAM"],
  "Primera Costa Rica": ["SAP", "LDA", "HER", "CAR", "SAN", "LIB", "PER", "GUA"],
  "Liga Expansión": ["ATN", "CEL", "UDG", "MIN", "VEN", "MOR", "CAN", "TPT"],
  "Swiss Super League": ["YB", "BAS", "LUG", "ZUR", "SER", "SG", "LAU", "LUZ"],
  "Scottish Premiership": ["CEL", "RAN", "ABE", "HEA", "HIB", "MOT", "DUN", "STJ"],
  "Austrian Bundesliga": ["RBS", "STU", "RAP", "AUS", "LASK", "WAC", "HAR", "BW"],
  "Primera División": ["PEN", "NAC", "CER", "LIB", "OLI", "GUA", "TAC", "CAR"],
  "Segunda División": ["RAC", "OVD", "MIR", "ALM", "ELC", "GRA", "ZAR", "LEV"],
  "Liga FPD": ["SAP", "LDA", "HER", "CAR", "SAN", "PER"],
};

function buildSeries(
  seedKey: string,
  leagueName: string,
  seasonRating: number,
): ReadonlyArray<DomesticMatchRating> {
  const pool = LEAGUE_OPPONENTS[leagueName] ?? [
    "RIV",
    "ATL",
    "NAC",
    "UNI",
    "DEP",
    "SPO",
  ];
  let hash = 0;
  for (let i = 0; i < seedKey.length; i += 1) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }

  const deltas = [-0.2, 0.3, -0.1, 0.2, 0.1];
  const matches: DomesticMatchRating[] = [];
  for (let i = 0; i < 5; i += 1) {
    const opp = pool[(hash + i * 3) % pool.length];
    const jitter = (((hash >> (i * 3)) & 3) - 1.5) * 0.12;
    const raw = Math.max(5.5, Math.min(9.5, seasonRating + deltas[i] + jitter));
    const rating = Math.round(raw * 10) / 10;
    const result: "G" | "E" | "P" =
      rating >= 7.2 ? "G" : rating >= 6.6 ? "E" : "P";
    matches.push({ opponent: opp, rating, result });
  }
  return matches;
}

function club(
  id: string,
  clubName: string,
  leagueName: string,
  seasonRating: number,
  sofascoreId?: number,
  customMatches?: ReadonlyArray<DomesticMatchRating>,
): DomesticClubSeed {
  return {
    clubName,
    leagueName,
    sofascoreId,
    seasonRating,
    lastMatches: customMatches ?? buildSeries(id, leagueName, seasonRating),
  };
}

export const DOMESTIC_CLUBS: Readonly<Record<string, DomesticClubSeed>> = {
  // ARG
  "emiliano-martinez": club("emiliano-martinez", "Aston Villa", "Premier League", 7.38, 159665, [
    { opponent: "MCI", rating: 7.7, result: "G" },
    { opponent: "BRE", rating: 7.2, result: "G" },
    { opponent: "NOT", rating: 7.5, result: "E" },
    { opponent: "SOU", rating: 7.4, result: "G" },
    { opponent: "WHU", rating: 7.1, result: "E" },
  ]),
  "franco-armani": club("franco-armani", "River Plate", "Liga Profesional", 7.02, 138370),
  "cristian-romero": club("cristian-romero", "Tottenham", "Premier League", 7.28, 829932, [
    { opponent: "ARS", rating: 7.4, result: "E" },
    { opponent: "CHE", rating: 7.1, result: "P" },
    { opponent: "NEW", rating: 7.6, result: "G" },
    { opponent: "FUL", rating: 7.2, result: "E" },
    { opponent: "AVL", rating: 7.3, result: "G" },
  ]),
  "lisandro-martinez": club("lisandro-martinez", "Man. United", "Premier League", 7.15, 859999),
  "nahuel-molina": club("nahuel-molina", "Atlético Madrid", "LaLiga", 7.05, 847221),
  "nicolas-tagliafico": club("nicolas-tagliafico", "Olympique Lyon", "Ligue 1", 7.18, 255779),
  "alexis-mac-allister": club("alexis-mac-allister", "Liverpool", "Premier League", 7.56, 895572, [
    { opponent: "MCI", rating: 7.9, result: "G" },
    { opponent: "NEW", rating: 7.5, result: "E" },
    { opponent: "EVE", rating: 7.4, result: "E" },
    { opponent: "FUL", rating: 7.7, result: "G" },
    { opponent: "TOT", rating: 7.8, result: "G" },
  ]),
  "rodrigo-de-paul": club("rodrigo-de-paul", "Atlético Madrid", "LaLiga", 7.34, 344738),
  "enzo-fernandez": club("enzo-fernandez", "Chelsea", "Premier League", 7.42, 974505),
  "angel-di-maria": club("angel-di-maria", "Benfica", "Liga Portugal", 7.75, 42595),
  "giovani-lo-celso": club("giovani-lo-celso", "Real Betis", "LaLiga", 7.32, 795579),
  "lionel-messi": club("lionel-messi", "Inter Miami", "MLS", 8.24, 12994, [
    { opponent: "CLB", rating: 8.7, result: "G" },
    { opponent: "ATL", rating: 7.8, result: "E" },
    { opponent: "NYC", rating: 8.4, result: "G" },
    { opponent: "TOR", rating: 8.1, result: "G" },
    { opponent: "NE", rating: 8.9, result: "G" },
  ]),
  "lautaro-martinez": club("lautaro-martinez", "Inter de Milán", "Serie A", 7.62, 823984, [
    { opponent: "NAP", rating: 7.5, result: "E" },
    { opponent: "PAR", rating: 8.0, result: "G" },
    { opponent: "LAZ", rating: 7.7, result: "G" },
    { opponent: "COM", rating: 7.4, result: "G" },
    { opponent: "CAG", rating: 7.8, result: "G" },
  ]),
  "julian-alvarez": club("julian-alvarez", "Atlético Madrid", "LaLiga", 7.54, 944656),

  // PER
  "pedro-gallese": club("pedro-gallese", "Orlando City", "MLS", 7.04, 240147),
  "carlos-zambrano": club("carlos-zambrano", "Alianza Lima", "Liga 1 Perú", 6.82, 41278),
  "alexander-callens": club("alexander-callens", "AEK Atenas", "Liga Profesional", 6.95),
  "luis-advincula": club("luis-advincula", "Boca Juniors", "Liga Profesional", 6.98, 128019),
  "wilder-cartagena": club("wilder-cartagena", "Orlando City", "MLS", 6.91, 326067),
  "gianluca-lapadula": club("gianluca-lapadula", "Cagliari", "Serie A", 6.78, 145632),

  // CHI
  "claudio-bravo": club("claudio-bravo", "Real Betis", "LaLiga", 6.94, 14231),
  "gabriel-suazo": club("gabriel-suazo", "Toulouse", "Ligue 1", 7.08, 795826),
  "mauricio-isla": club("mauricio-isla", "Colo-Colo", "Primera Chile", 6.96, 26087),
  "diego-valdes": club("diego-valdes", "América", "Liga MX", 7.12, 341792),
  "rodrigo-echeverria": club("rodrigo-echeverria", "Huracán", "Liga Profesional", 7.18),
  "alexis-sanchez": club("alexis-sanchez", "Udinese", "Serie A", 7.02, 22854),

  // CAN
  "maxime-crepeau": club("maxime-crepeau", "Portland Timbers", "MLS", 7.06, 232856),
  "dayne-st-clair": club("dayne-st-clair", "Minnesota United", "MLS", 6.94),
  "alphonso-davies": club("alphonso-davies", "Bayern Múnich", "Bundesliga", 7.48, 843665),
  "alistair-johnston": club("alistair-johnston", "Celtic", "Scottish Premiership", 7.26, 987611),
  "moise-bombito": club("moise-bombito", "Niza", "Ligue 1", 7.11),
  "derek-cornelius": club("derek-cornelius", "Olympique Marsella", "Ligue 1", 6.96),
  "stephen-eustaquio": club("stephen-eustaquio", "Porto", "Liga Portugal", 7.22, 859401),
  "tajon-buchanan": club("tajon-buchanan", "Inter de Milán", "Serie A", 6.89, 976319),
  "ismael-kone": club("ismael-kone", "Olympique Marsella", "Ligue 1", 6.92),
  "jonathan-david": club("jonathan-david", "Lille", "Ligue 1", 7.46, 922577),
  "cyle-larin": club("cyle-larin", "Mallorca", "LaLiga", 6.94, 793232),

  // MEX
  "julio-gonzalez": club("julio-gonzalez", "Pumas UNAM", "Liga MX", 7.05),
  "johan-vasquez": club("johan-vasquez", "Genoa", "Serie A", 7.16, 924405),
  "gerardo-arteaga": club("gerardo-arteaga", "Monterrey", "Liga MX", 7.02),
  "luis-romo": club("luis-romo", "Cruz Azul", "Liga MX", 7.14),
  "edson-alvarez": club("edson-alvarez", "West Ham", "Premier League", 6.88, 845391),
  "santiago-gimenez": club("santiago-gimenez", "Feyenoord", "Eredivisie", 7.36, 907668),

  // ECU
  "alexander-dominguez": club("alexander-dominguez", "LDU Quito", "LigaPro Ecuador", 7.12),
  "piero-hincapie": club("piero-hincapie", "Bayer Leverkusen", "Bundesliga", 7.38, 1002536),
  "william-pacho": club("william-pacho", "PSG", "Ligue 1", 7.32, 991247),
  "moises-caicedo": club("moises-caicedo", "Chelsea", "Premier League", 7.44, 987650),
  "kendry-paez": club("kendry-paez", "Independiente del Valle", "LigaPro Ecuador", 7.25),
  "enner-valencia": club("enner-valencia", "Internacional", "Brasileirão", 7.18, 134487),

  // VEN
  "rafael-romo": club("rafael-romo", "Universidad Católica", "LigaPro Ecuador", 7.18),
  "jon-aramburu": club("jon-aramburu", "Real Sociedad", "LaLiga", 7.16, 1134211),
  "nahuel-ferraresi": club("nahuel-ferraresi", "São Paulo", "Brasileirão", 6.95),
  "yangel-herrera": club("yangel-herrera", "Girona", "LaLiga", 7.14, 835847),
  "eduard-bello": club("eduard-bello", "Barcelona SC", "LigaPro Ecuador", 6.98),
  "salomon-rondon": club("salomon-rondon", "Pachuca", "Liga MX", 7.34, 43997),

  // JAM
  "andre-blake": club("andre-blake", "Philadelphia Union", "MLS", 7.02, 558498),
  "ethan-pinnock": club("ethan-pinnock", "Brentford", "Premier League", 7.08, 804736),
  "dexter-lembikisa": club("dexter-lembikisa", "Wolverhampton", "Premier League", 6.52),
  "bobby-reid": club("bobby-reid", "Leicester City", "Premier League", 6.76, 151598),
  "demarai-gray": club("demarai-gray", "Al-Ettifaq", "Liga Saudi", 6.84, 344736),
  "michail-antonio": club("michail-antonio", "West Ham", "Premier League", 6.86, 48828),

  // USA
  "matt-turner": club("matt-turner", "Crystal Palace", "Premier League", 6.74, 839604),
  "antonee-robinson": club("antonee-robinson", "Fulham", "Premier League", 7.36, 803028),
  "chris-richards": club("chris-richards", "Crystal Palace", "Premier League", 6.94, 945112),
  "weston-mckennie": club("weston-mckennie", "Juventus", "Serie A", 7.16, 859236),
  "christian-pulisic": club("christian-pulisic", "AC Milan", "Serie A", 7.64, 817957, [
    { opponent: "EMP", rating: 7.9, result: "G" },
    { opponent: "ATA", rating: 7.4, result: "P" },
    { opponent: "GEN", rating: 7.5, result: "E" },
    { opponent: "VER", rating: 7.8, result: "G" },
    { opponent: "ROM", rating: 7.6, result: "E" },
  ]),
  "folarin-balogun": club("folarin-balogun", "AS Mónaco", "Ligue 1", 7.06, 987615),

  // URU
  "sergio-rochet": club("sergio-rochet", "Internacional", "Brasileirão", 7.22, 333071),
  "franco-israel": club("franco-israel", "Sporting CP", "Liga Portugal", 6.94),
  "ronald-araujo": club("ronald-araujo", "FC Barcelona", "LaLiga", 7.34, 924872),
  "mathias-olivera": club("mathias-olivera", "Napoli", "Serie A", 7.24, 845119),
  "nahitan-nandez": club("nahitan-nandez", "Al-Qadsiah", "Liga Saudi", 7.18, 795610),
  "jose-maria-gimenez": club("jose-maria-gimenez", "Atlético Madrid", "LaLiga", 7.21, 319437),
  "federico-valverde": club("federico-valverde", "Real Madrid", "LaLiga", 7.72, 831808, [
    { opponent: "ATH", rating: 7.6, result: "P" },
    { opponent: "GIR", rating: 7.9, result: "G" },
    { opponent: "RAY", rating: 7.5, result: "E" },
    { opponent: "SEV", rating: 8.1, result: "G" },
    { opponent: "VAL", rating: 7.6, result: "G" },
  ]),
  "nicolas-de-la-cruz": club("nicolas-de-la-cruz", "Flamengo", "Brasileirão", 7.36, 800083),
  "manuel-ugarte": club("manuel-ugarte", "Man. United", "Premier League", 7.14, 907638),
  "facundo-pellistri": club("facundo-pellistri", "Panathinaikos", "Liga Profesional", 7.04),
  "darwin-nunez": club("darwin-nunez", "Liverpool", "Premier League", 7.18, 924871),
  "luis-suarez": club("luis-suarez", "Inter Miami", "MLS", 7.52, 16943),

  // PAN
  "orlando-mosquera": club("orlando-mosquera", "Al-Fayha", "Liga Saudi", 6.82),
  "michael-murillo": club("michael-murillo", "Olympique Marsella", "Ligue 1", 7.02),
  "jose-cordoba": club("jose-cordoba", "Norwich City", "Championship", 6.94),
  "adalberto-carrasquilla": club("adalberto-carrasquilla", "Houston Dynamo", "MLS", 7.08, 916207),
  "edgar-barcenas": club("edgar-barcenas", "Mazatlán", "Liga MX", 6.84),
  "jose-fajardo": club("jose-fajardo", "Universidad Católica", "LigaPro Ecuador", 6.88),

  // BOL
  "guillermo-viscarra": club("guillermo-viscarra", "The Strongest", "División Profesional", 6.72),
  "luis-haquin": club("luis-haquin", "Ponte Preta", "Brasileirão", 6.68),
  "roberto-fernandez": club("roberto-fernandez", "Akron Tolyatti", "Premier League Rusa", 6.74),
  "ramiro-vaca": club("ramiro-vaca", "Bolívar", "División Profesional", 6.92),
  "gabriel-villamil": club("gabriel-villamil", "LDU Quito", "LigaPro Ecuador", 6.76),
  "carmelo-algaranaz": club("carmelo-algaranaz", "Kalamata", "División Profesional", 6.62),

  // BRA
  "alisson-becker": club("alisson-becker", "Liverpool", "Premier League", 7.28, 243609),
  bento: club("bento", "Al-Nassr", "Liga Saudi", 6.98),
  marquinhos: club("marquinhos", "PSG", "Ligue 1", 7.26, 155995),
  "eder-militao": club("eder-militao", "Real Madrid", "LaLiga", 7.12, 822519),
  wendell: club("wendell", "Porto", "Liga Portugal", 6.96, 336606),
  "gabriel-magalhaes": club("gabriel-magalhaes", "Arsenal", "Premier League", 7.34, 835852),
  "bruno-guimaraes": club("bruno-guimaraes", "Newcastle", "Premier League", 7.42, 866469),
  "lucas-paqueta": club("lucas-paqueta", "West Ham", "Premier League", 7.22, 839981),
  "joao-gomes": club("joao-gomes", "Wolverhampton", "Premier League", 7.08, 1011343),
  "vinicius-jr": club("vinicius-jr", "Real Madrid", "LaLiga", 7.92, 868812, [
    { opponent: "OSA", rating: 8.6, result: "G" },
    { opponent: "LEG", rating: 7.8, result: "G" },
    { opponent: "GIR", rating: 7.5, result: "G" },
    { opponent: "RAY", rating: 7.9, result: "E" },
    { opponent: "SEV", rating: 8.0, result: "G" },
  ]),
  "rodrygo-goes": club("rodrygo-goes", "Real Madrid", "LaLiga", 7.46, 910536),
  raphinha: club("raphinha", "FC Barcelona", "LaLiga", 7.98, 831005, [
    { opponent: "MLL", rating: 8.4, result: "G" },
    { opponent: "BET", rating: 7.6, result: "E" },
    { opponent: "LEG", rating: 7.5, result: "P" },
    { opponent: "ATM", rating: 8.1, result: "E" },
    { opponent: "ATH", rating: 8.2, result: "G" },
  ]),

  // COL
  "camilo-vargas": club("camilo-vargas", "Atlas", "Liga MX", 7.24, 114196),
  "david-ospina": club("david-ospina", "Atlético Nacional", "Liga BetPlay", 6.92, 33834),
  "daniel-munoz": club("daniel-munoz", "Crystal Palace", "Premier League", 7.34, 868395),
  "davinson-sanchez": club("davinson-sanchez", "Galatasaray", "Süper Lig", 7.42, 794941),
  "johan-mojica": club("johan-mojica", "Mallorca", "LaLiga", 7.12, 232853),
  "carlos-cuesta": club("carlos-cuesta", "Genk", "Jupiler Pro League", 7.06, 868799),
  "james-rodriguez": club("james-rodriguez", "Rayo Vallecano", "LaLiga", 7.18, 93252),
  "richard-rios": club("richard-rios", "Palmeiras", "Brasileirão", 7.38, 1046736),
  "jefferson-lerma": club("jefferson-lerma", "Crystal Palace", "Premier League", 7.04, 344871),
  "jhon-arias": club("jhon-arias", "Fluminense", "Brasileirão", 7.46, 921330),
  "luis-diaz": club("luis-diaz", "Liverpool", "Premier League", 7.68, 794939, [
    { opponent: "NEW", rating: 7.4, result: "E" },
    { opponent: "FUL", rating: 7.5, result: "E" },
    { opponent: "TOT", rating: 8.4, result: "G" },
    { opponent: "LEI", rating: 7.6, result: "G" },
    { opponent: "WHU", rating: 7.9, result: "G" },
  ]),
  "jhon-cordoba": club("jhon-cordoba", "Krasnodar", "Premier League Rusa", 7.36, 134479),
  "rafael-santos-borre": club("rafael-santos-borre", "Internacional", "Brasileirão", 7.12, 576296),

  // PAR
  "rodrigo-morinigo": club("rodrigo-morinigo", "Libertad", "Primera División", 6.84),
  "gustavo-gomez": club("gustavo-gomez", "Palmeiras", "Brasileirão", 7.18, 305418),
  "omar-alderete": club("omar-alderete", "Getafe", "LaLiga", 7.06, 859233),
  "julio-enciso": club("julio-enciso", "Brighton", "Premier League", 6.96, 987619),
  "miguel-almiron": club("miguel-almiron", "Newcastle", "Premier League", 6.72, 340929),
  "alex-arce": club("alex-arce", "LDU Quito", "LigaPro Ecuador", 7.34),

  // CRC
  "patrick-sequeira": club("patrick-sequeira", "Casa Pia", "Liga Portugal", 7.16),
  "francisco-calvo": club("francisco-calvo", "Hatayspor", "Süper Lig", 6.86, 260962),
  "jeyland-mitchell": club("jeyland-mitchell", "Feyenoord", "Eredivisie", 6.88),
  "brandon-aguilera": club("brandon-aguilera", "Rio Ave", "Liga Portugal", 6.82),
  "joel-campbell": club("joel-campbell", "Alajuelense", "Primera Costa Rica", 6.88, 148520),
  "manfred-ugalde": club("manfred-ugalde", "Spartak Moscú", "Premier League Rusa", 7.42, 974896, [
    { opponent: "CSK", rating: 7.4, result: "G" },
    { opponent: "AKR", rating: 8.1, result: "G" },
    { opponent: "LOK", rating: 8.6, result: "G" },
    { opponent: "KRA", rating: 7.8, result: "G" },
    { opponent: "PAR", rating: 7.5, result: "G" },
  ]),
};
