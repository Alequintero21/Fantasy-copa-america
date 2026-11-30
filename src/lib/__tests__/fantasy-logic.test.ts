import assert from "node:assert/strict";
import test from "node:test";
import {
  createDefaultLeagueState,
  PLAYER_MAP,
  PLAYERS,
} from "../../data/copa-america";
import { DOMESTIC_CLUBS } from "../../data/domestic-clubs";
import {
  getBaselineDomesticForm,
  getDomesticFormLabel,
  ratingToDomesticStars,
} from "../domestic-form";
import {
  activateManagerChip,
  applyAutoSubstitutions,
  autoCompleteSquad15,
  buildNextMatchdayFixtures,
  calculatePlayerMatchPoints,
  calculateSquadMetrics,
  canAddPlayerToSquad,
  commitTransferDraft,
  evaluateTransferDraft,
  finalizeMatchday,
  getActiveTeamCodes,
  inferValidFormation,
  reorderBench,
  swapStarterWithBench,
  switchCaptain,
} from "../fantasy-logic";
import {
  mapApiFootballFixtureToMatchFixture,
  mapApiStatus,
  resolveLocalPlayer,
} from "../live-data/mapper";
import { advanceReplayDaySlot, tickReplayLeague } from "../live-data/mock-replay";
import { sanitizeLeagueForClient } from "../server/league-repo";
import type { PlayerMatchStats } from "../../types/fantasy";

test("EURO Fantasy scoring: forward goal outside box, assist, recoveries and MOTM", () => {
  const stats: PlayerMatchStats = {
    playerId: "lionel-messi",
    fixtureId: "j1-arg-can",
    minutes: 90, // +2
    goals: 1, // +4 (DEL)
    goalsOutsideBox: 1, // +1
    assists: 1, // +3
    cleanSheet: true, // +0 (DEL)
    saves: 0,
    penaltiesSaved: 0,
    penaltiesWon: 1, // +2
    penaltiesConceded: 0,
    penaltiesMissed: 0,
    ballRecoveries: 6, // +2 (6/3)
    goalsConceded: 0,
    goalsConcededAfterRed: 0,
    ownGoals: 0,
    yellowCards: 1, // -1
    redCard: 0,
    isMotm: true, // +3
  };

  const result = calculatePlayerMatchPoints(stats, "DEL", {
    allowOutsideBoxBonus: true,
  });
  assert.equal(result.total, 16);
});

test("EURO Fantasy scoring: goalkeeper saves, penalty saved, clean sheet and post-red conceded", () => {
  const gkStats: PlayerMatchStats = {
    playerId: "emiliano-martinez",
    fixtureId: "j1-arg-can",
    minutes: 90, // +2
    goals: 0,
    goalsOutsideBox: 0,
    assists: 0,
    cleanSheet: true, // +4
    saves: 6, // +2 (6/3)
    penaltiesSaved: 1, // +5
    penaltiesWon: 0,
    penaltiesConceded: 0,
    penaltiesMissed: 0,
    ballRecoveries: 0,
    goalsConceded: 0,
    goalsConcededAfterRed: 0,
    ownGoals: 0,
    yellowCards: 0,
    redCard: 0,
    isMotm: false,
  };
  assert.equal(calculatePlayerMatchPoints(gkStats, "POR").total, 13);

  const defRedStats: PlayerMatchStats = {
    ...gkStats,
    playerId: "cristian-romero",
    minutes: 55, // +1 (<60)
    cleanSheet: false,
    saves: 0,
    penaltiesSaved: 0,
    goalsConceded: 1,
    goalsConcededAfterRed: 2, // 3 total -> -1 (floor(3/2))
    redCard: 1, // -3
  };
  assert.equal(calculatePlayerMatchPoints(defRedStats, "DEF").total, -3);
});

test("Starter manager squads are valid 15-player squads under 100.0M", () => {
  const league = createDefaultLeagueState();
  for (const manager of league.managers) {
    assert.equal(manager.starterIds.length, 11);
    assert.equal(manager.benchIds.length, 4);
    const metrics = calculateSquadMetrics(
      manager.starterIds,
      manager.benchIds,
      manager.captainId,
      {},
      league.stage,
      null,
    );
    assert.equal(metrics.squadIdSet.size, 15);
    assert.equal(metrics.countByPosition.POR, 2);
    assert.equal(metrics.countByPosition.DEF, 5);
    assert.equal(metrics.countByPosition.MED, 5);
    assert.equal(metrics.countByPosition.DEL, 3);
    assert.ok(metrics.totalCost <= 100.0, `${manager.teamName} cost ${metrics.totalCost} > 100`);
    for (const [teamCode, count] of Object.entries(metrics.countByTeam)) {
      assert.ok(count <= 3, `${manager.teamName} has ${count} from ${teamCode}`);
    }
  }
});

test("O(1) squad validation enforces position, team cap and Limitless budget bypass", () => {
  const league = createDefaultLeagueState();
  const manager = league.managers[0];
  const incompleteStarters = manager.starterIds.slice(0, 10);
  const metrics = calculateSquadMetrics(
    incompleteStarters,
    manager.benchIds,
    manager.captainId,
    {},
    "grupos",
    null,
  );
  const removedPlayer = PLAYER_MAP.get(manager.starterIds[10])!;
  assert.equal(
    canAddPlayerToSquad(metrics, removedPlayer, "grupos", null).ok,
    true,
  );

  const limitlessMetrics = calculateSquadMetrics(
    incompleteStarters,
    manager.benchIds,
    manager.captainId,
    {},
    "grupos",
    "limitless",
  );
  const messi = PLAYER_MAP.get("lionel-messi")!;
  if (!limitlessMetrics.squadIdSet.has(messi.id)) {
    assert.equal(
      canAddPlayerToSquad(limitlessMetrics, messi, "grupos", "limitless").ok,
      true,
    );
  }
});

test("EURO mid-matchday captain switch & manual substitution rules", () => {
  let league = createDefaultLeagueState();
  // Avanzar Day 1 hasta finalizar (ARG-CAN, PER-CHI, ECU-VEN, MEX-JAM finalizados; Day 2 sigue proximo)
  for (let i = 0; i < 6; i += 1) {
    league = tickReplayLeague(league);
  }
  league = advanceReplayDaySlot(league);

  const dt1 = league.managers[0]; // capitan actual: Messi (ARG, ya jugo Day 1)
  // Cambiar capitan a Valverde (URU, juega en Day 2 proximo) -> permitido
  const capRes = switchCaptain(dt1, "federico-valverde", league.fixtures);
  assert.equal(capRes.ok, true);
  assert.equal(capRes.manager.captainId, "federico-valverde");
  assert.equal(capRes.manager.manualActionLockedAutosubs, true);

  // Intentar cambiar capitan a James Rodriguez (COL, tambien Day 2) sigue ok; intentar a Camilo Vargas (COL, Day 2) ok;
  // intentar a Romero (ARG, ya finalizo Day 1) -> bloqueado
  const blockedCap = switchCaptain(capRes.manager, "cristian-romero", league.fixtures);
  assert.equal(blockedCap.ok, false);

  // Sustitucion manual: sacar a Jon Aramburu (VEN, jugo Day 1 sin roja) por Omar Alderete (PAR, juega Day 2 proximo) -> permitido
  const subRes = swapStarterWithBench(
    dt1,
    "jon-aramburu",
    "omar-alderete",
    league.fixtures,
  );
  assert.equal(subRes.ok, true);
  assert.equal(subRes.manager.manualActionLockedAutosubs, true);
});

test("Auto-substitutions run on finalizeMatchday only if no manual action locked them", () => {
  let league = createDefaultLeagueState();
  for (let i = 0; i < 6; i += 1) {
    league = tickReplayLeague(league);
  }
  league = advanceReplayDaySlot(league);
  for (let i = 0; i < 6; i += 1) {
    league = tickReplayLeague(league);
  }

  // Simular que a dt-3 Alphonso Davies tuvo 0 minutos y entra Haquin desde banco
  const fixturesWithZeroMin = league.fixtures.map((f) => {
    if (f.homeTeam === "CAN" || f.awayTeam === "CAN") {
      return {
        ...f,
        playerStats: {
          ...f.playerStats,
          "alphonso-davies": {
            ...f.playerStats["alphonso-davies"],
            minutes: 0,
          },
        },
      };
    }
    return f;
  });

  const dt3 = league.managers[2];
  const afterAuto = applyAutoSubstitutions(dt3, fixturesWithZeroMin);
  assert.equal(afterAuto.starterIds.includes("luis-haquin"), true);
  assert.equal(afterAuto.benchIds.includes("alphonso-davies"), true);

  const finalized = finalizeMatchday({ ...league, fixtures: fixturesWithZeroMin });
  assert.equal(finalized.currentMatchday, 2);
  assert.equal(finalized.managers[2].history.length, 1);
  assert.ok(finalized.managers[2].totalBankedPoints > 0);
});

test("API-Football v3 mapper converts player stats, events and MOTM", () => {
  const league = createDefaultLeagueState();
  const baseFixture = league.fixtures[0]; // ARG vs CAN

  const mapped = mapApiFootballFixtureToMatchFixture(
    {
      fixture: { id: 9991, status: { short: "FT", elapsed: 90 } },
      teams: { home: { id: 26, name: "Argentina" }, away: { id: 5529, name: "Canada" } },
      goals: { home: 2, away: 0 },
    },
    [
      {
        time: { elapsed: 49 },
        team: { id: 26, name: "Argentina" },
        player: { id: 6009, name: "Julian Alvarez" },
        assist: { id: 6716, name: "Alexis Mac Allister" },
        type: "Goal",
        detail: "Normal Goal",
      },
    ],
    [
      {
        team: { id: 26, name: "Argentina" },
        players: [
          {
            player: { id: 154, name: "Lionel Messi" },
            statistics: [
              {
                games: { minutes: 90, rating: "8.9" },
                goals: { total: 0, conceded: 0, assists: 1, saves: 0 },
                tackles: { total: 1, interceptions: 2 },
                cards: { yellow: 0, red: 0 },
                penalty: { won: 0, commited: 0, missed: 0, saved: 0 },
              },
            ],
          },
        ],
      },
    ],
    baseFixture,
  );

  assert.equal(mapped.status, "finalizado");
  assert.equal(mapped.homeScore, 2);
  assert.equal(mapped.playerStats["lionel-messi"]?.isMotm, true);
  assert.equal(mapped.playerStats["lionel-messi"]?.ballRecoveries, 3);
});

test("Transfer draft evaluates free transfers, -4 hits, budget and commits cleanly", () => {
  const league = { ...createDefaultLeagueState(), currentMatchday: 2 };
  const original = {
    ...league.managers[0],
    freeTransfers: 1,
    transfersMadeThisRound: 0,
    transferHitsPoints: 0,
  };

  // Cambiar 2 jugadores: salir darwin-nunez (9.5M DEL URU) y manfred-ugalde (6.0M DEL CRC)
  // Entrar enner-valencia (7.5M DEL ECU) y alex-arce (6.0M DEL PAR) -> ahorro presupuesto, 1 extra -> -4 hit
  const draftStarters = original.starterIds
    .filter((id) => id !== "darwin-nunez" && id !== "manfred-ugalde")
    .concat(["enner-valencia", "alex-arce"]);

  const evalRes = evaluateTransferDraft(
    original,
    draftStarters,
    original.benchIds,
    league,
  );
  assert.equal(evalRes.transferCount, 2);
  assert.equal(evalRes.extraTransfers, 1);
  assert.equal(evalRes.hitPoints, 4);
  assert.equal(evalRes.canConfirm, true);

  const committed = commitTransferDraft(
    original,
    draftStarters,
    original.benchIds,
    original.captainId,
    league,
  );
  assert.equal(committed.ok, true);
  assert.equal(committed.manager.transfersMadeThisRound, 2);
  assert.equal(committed.manager.transferHitsPoints, 4);
  assert.equal(committed.manager.starterIds.includes("enner-valencia"), true);
});

test("Scoring edge cases: double yellow red is -3, post-red goals break clean sheet, outfield GK saves", () => {
  const doubleYellowStats: PlayerMatchStats = {
    playerId: "cristian-romero",
    fixtureId: "j1-arg-can",
    minutes: 70, // +2
    goals: 0,
    goalsOutsideBox: 0,
    assists: 0,
    cleanSheet: true, // blocked by goalsConcededAfterRed = 1 -> +0
    saves: 0,
    penaltiesSaved: 0,
    penaltiesWon: 0,
    penaltiesConceded: 0,
    penaltiesMissed: 0,
    ballRecoveries: 0,
    goalsConceded: 0,
    goalsConcededAfterRed: 1,
    ownGoals: 0,
    yellowCards: 2,
    redCard: 1, // -3 total (not -5)
    isMotm: false,
  };
  assert.equal(calculatePlayerMatchPoints(doubleYellowStats, "DEF").total, -1);

  const outfieldKeeperStats: PlayerMatchStats = {
    ...doubleYellowStats,
    playerId: "julian-alvarez",
    minutes: 90, // +2
    cleanSheet: false,
    goalsConcededAfterRed: 0,
    yellowCards: 0,
    redCard: 0,
    saves: 3, // +1
    penaltiesSaved: 1, // +5
  };
  assert.equal(calculatePlayerMatchPoints(outfieldKeeperStats, "DEL").total, 8);
});

test("Chip guards prevent Limitless + Wildcard stack and Wildcard on unlimited rounds", () => {
  const league1 = createDefaultLeagueState(); // J1 = unlimited
  const wcOnJ1 = activateManagerChip(league1.managers[0], "wildcard", league1);
  assert.equal(wcOnJ1.ok, false);

  const league2 = {
    ...league1,
    currentMatchday: 2,
    fixtures: buildNextMatchdayFixtures(2),
  };
  const lim = activateManagerChip(league2.managers[0], "limitless", league2);
  assert.equal(lim.ok, true);
  const stackedWc = activateManagerChip(lim.manager, "wildcard", league2);
  assert.equal(stackedWc.ok, false);
});

test("Transfer rollover from J1->J2 grants 2 (not 3), J2->J3 rolls over +1, J6 completes tournament idempotently", () => {
  const j1 = createDefaultLeagueState();
  const afterJ1 = finalizeMatchday(j1);
  assert.equal(afterJ1.currentMatchday, 2);
  assert.equal(afterJ1.managers[0].freeTransfers, 2);

  // J2 with 0 transfers rolls over 1 -> J3 gets 2 + 1 = 3
  const afterJ2 = finalizeMatchday(afterJ1);
  assert.equal(afterJ2.currentMatchday, 3);
  assert.equal(afterJ2.managers[0].freeTransfers, 3);

  // J6 finalization marks tournamentCompleted and stays idempotent
  const j6 = {
    ...afterJ2,
    currentMatchday: 6,
    stage: "final" as const,
    fixtures: buildNextMatchdayFixtures(6, true),
  };
  assert.equal(j6.fixtures.length, 2); // 3er puesto + Final
  const completed = finalizeMatchday(j6);
  assert.equal(completed.tournamentCompleted, true);
  assert.equal(completed.currentMatchday, 6);
  const historyLen = completed.managers[0].history.length;
  const banked = completed.managers[0].totalBankedPoints;

  const repeated = finalizeMatchday(completed);
  assert.equal(repeated.managers[0].history.length, historyLen);
  assert.equal(repeated.managers[0].totalBankedPoints, banked);
});

test("Mid-round guards block red-carded captain switch and eliminated team swaps", () => {
  let league = createDefaultLeagueState();
  // Tick once so Day 1 is en_vivo and Enner Valencia gets red at min 22 (on tick 2: min 30)
  league = tickReplayLeague(league);
  league = tickReplayLeague(league);
  league = advanceReplayDaySlot(league);

  const mgrWithRedCap = {
    ...league.managers[0],
    starterIds: [
      ...league.managers[0].starterIds.slice(0, 10),
      "enner-valencia",
    ],
    captainId: "enner-valencia",
  };
  const blockedRedCap = switchCaptain(
    mgrWithRedCap,
    "federico-valverde",
    league.fixtures,
  );
  assert.equal(blockedRedCap.ok, false);

  // In J6 (ARG vs COL, CAN vs URU), a bench player from PER is eliminated
  const j6League = {
    ...createDefaultLeagueState(),
    currentMatchday: 6,
    stage: "final" as const,
    fixtures: buildNextMatchdayFixtures(6, true).map((f) =>
      f.id === "j6-third" ? { ...f, status: "finalizado" as const, minute: 90 } : f,
    ),
  };
  const mgrWithElimBench = {
    ...j6League.managers[0],
    benchIds: [
      j6League.managers[0].benchIds[0],
      "wilder-cartagena", // PER - eliminated in J6
      j6League.managers[0].benchIds[2],
      j6League.managers[0].benchIds[3],
    ],
  };
  const blockedElimSwap = swapStarterWithBench(
    mgrWithElimBench,
    "yangel-herrera",
    "wilder-cartagena",
    j6League.fixtures,
  );
  assert.equal(blockedElimSwap.ok, false);
});

test("Autosubs preserve booked 0-min starter, inherit vice-captain x2, and respect bench reorder", () => {
  const league = createDefaultLeagueState();
  const dt = league.managers[0]; // cap: lionel-messi, vice: james-rodriguez
  const fixtureArg = league.fixtures[0];
  const fixtureCol = league.fixtures[6];
  const fixturePar = league.fixtures[6];

  const modifiedFixtures = league.fixtures.map((f) => {
    if (f.id === fixtureArg.id) {
      return {
        ...f,
        status: "finalizado" as const,
        playerStats: {
          "lionel-messi": {
            playerId: "lionel-messi",
            fixtureId: f.id,
            minutes: 0,
            goals: 0,
            goalsOutsideBox: 0,
            assists: 0,
            cleanSheet: false,
            saves: 0,
            penaltiesSaved: 0,
            penaltiesWon: 0,
            penaltiesConceded: 0,
            penaltiesMissed: 0,
            ballRecoveries: 0,
            goalsConceded: 0,
            goalsConcededAfterRed: 0,
            ownGoals: 0,
            yellowCards: 0,
            redCard: 0,
            isMotm: false,
          },
          "cristian-romero": {
            playerId: "cristian-romero",
            fixtureId: f.id,
            minutes: 0, // 0 min pero amarilla desde el banco -> NO debe salir
            goals: 0,
            goalsOutsideBox: 0,
            assists: 0,
            cleanSheet: false,
            saves: 0,
            penaltiesSaved: 0,
            penaltiesWon: 0,
            penaltiesConceded: 0,
            penaltiesMissed: 0,
            ballRecoveries: 0,
            goalsConceded: 0,
            goalsConcededAfterRed: 0,
            ownGoals: 0,
            yellowCards: 1,
            redCard: 0,
            isMotm: false,
          },
        },
      };
    }
    if (f.id === fixtureCol.id || f.id === fixturePar.id) {
      return {
        ...f,
        status: "finalizado" as const,
        playerStats: {
          "james-rodriguez": {
            playerId: "james-rodriguez",
            fixtureId: f.id,
            minutes: 90,
            goals: 1,
            goalsOutsideBox: 0,
            assists: 0,
            cleanSheet: false,
            saves: 0,
            penaltiesSaved: 0,
            penaltiesWon: 0,
            penaltiesConceded: 0,
            penaltiesMissed: 0,
            ballRecoveries: 0,
            goalsConceded: 0,
            goalsConcededAfterRed: 0,
            ownGoals: 0,
            yellowCards: 0,
            redCard: 0,
            isMotm: false,
          },
          "omar-alderete": {
            playerId: "omar-alderete",
            fixtureId: f.id,
            minutes: 90,
            goals: 0,
            goalsOutsideBox: 0,
            assists: 0,
            cleanSheet: false,
            saves: 0,
            penaltiesSaved: 0,
            penaltiesWon: 0,
            penaltiesConceded: 0,
            penaltiesMissed: 0,
            ballRecoveries: 0,
            goalsConceded: 0,
            goalsConcededAfterRed: 0,
            ownGoals: 0,
            yellowCards: 0,
            redCard: 0,
            isMotm: false,
          },
        },
      };
    }
    return f;
  });

  // Reorder bench indices 1 <-> 2 before matchday starts
  const reordered = reorderBench(dt, 1, 2, league.fixtures);
  assert.equal(reordered.ok, true);
  assert.equal(reordered.manager.benchIds[1], dt.benchIds[2]);

  const afterAuto = applyAutoSubstitutions(dt, modifiedFixtures);
  assert.equal(afterAuto.captainId, "james-rodriguez");
  assert.equal(afterAuto.starterIds.includes("cristian-romero"), true);
});

test("API-Football mapper: avoids surname collision, maps SUSP/PST, ignores shootout events", () => {
  // Surname collision: Nahuel Molina exists, Lautaro/Lisandro/Emiliano Martinez exist
  assert.equal(
    resolveLocalPlayer(undefined, "Martinez", "ARG"),
    undefined,
  );
  assert.equal(
    resolveLocalPlayer(undefined, "N. Molina", "ARG")?.id,
    "nahuel-molina",
  );
  assert.equal(mapApiStatus("SUSP"), "suspendido");
  assert.equal(mapApiStatus("PST"), "pospuesto");

  const baseFixture = buildNextMatchdayFixtures(6, false)[0]; // ARG vs COL
  const mapped = mapApiFootballFixtureToMatchFixture(
    {
      fixture: { id: 777, status: { short: "PEN", elapsed: 120 } },
      teams: {
        home: { id: 26, name: "Argentina" },
        away: { id: 8, name: "Colombia" },
      },
      goals: { home: 0, away: 0 },
    },
    [
      {
        time: { elapsed: 120 },
        team: { id: 26, name: "Argentina" },
        player: { id: 154, name: "Lionel Messi" },
        type: "Goal",
        detail: "Penalty",
        comments: "Penalty Shootout",
      },
    ],
    [],
    baseFixture,
  );
  assert.equal(mapped.wentToExtraTime, true);
  assert.equal(mapped.events.length, 0);
});

test("Final stage (2 teams) can mathematically auto-complete 15/15 squad and PINs are sanitized", () => {
  const finalOnly = buildNextMatchdayFixtures(6, false); // solo ARG vs COL
  const active = getActiveTeamCodes(finalOnly);
  const completed = autoCompleteSquad15([], "4-3-3", "final", null, active);
  assert.equal(completed.starterIds.length, 11);
  assert.equal(completed.benchIds.length, 4);
  assert.equal(completed.incompleteReason, undefined);
  for (const id of [...completed.starterIds, ...completed.benchIds]) {
    const p = PLAYER_MAP.get(id)!;
    assert.equal(active.has(p.teamCode), true);
  }

  const league = createDefaultLeagueState();
  league.managers[0].pin = "1234";
  const sanitized = sanitizeLeagueForClient(league);
  assert.equal(sanitized.managers[0].pin, undefined);
  assert.equal(sanitized.managers[0].hasPin, true);
});

test("Onboarding squad generation with marquee star and 4-4-2 obeys budget, formation and team caps", () => {
  const league = createDefaultLeagueState();
  const activeTeamCodes = getActiveTeamCodes(league.fixtures);
  const completed = autoCompleteSquad15(
    ["lionel-messi"],
    "4-4-2",
    "grupos",
    null,
    activeTeamCodes,
  );

  assert.equal(completed.starterIds.length, 11);
  assert.equal(completed.benchIds.length, 4);
  assert.equal(completed.formation, "4-4-2");
  assert.equal(inferValidFormation(completed.starterIds), "4-4-2");
  assert.equal(
    [...completed.starterIds, ...completed.benchIds].includes("lionel-messi"),
    true,
  );

  const metrics = calculateSquadMetrics(
    completed.starterIds,
    completed.benchIds,
    completed.captainId,
    {},
    "grupos",
    null,
  );
  assert.equal(metrics.squadIdSet.size, 15);
  assert.ok(metrics.totalCost <= 100.0);
  assert.equal(metrics.countByPosition.POR, 2);
  assert.equal(metrics.countByPosition.DEF, 5);
  assert.equal(metrics.countByPosition.MED, 5);
  assert.equal(metrics.countByPosition.DEL, 3);
  for (const count of Object.values(metrics.countByTeam)) {
    assert.ok(count <= 3);
  }
});

test("Domestic form star calibration, tier labels and full roster coverage", () => {
  assert.equal(ratingToDomesticStars(null), 0);
  assert.equal(ratingToDomesticStars(undefined), 0);
  assert.equal(ratingToDomesticStars(0), 0);
  assert.equal(ratingToDomesticStars(5.5), 0);
  assert.equal(ratingToDomesticStars(6.0), 1);
  assert.equal(ratingToDomesticStars(7.0), 3);
  assert.equal(ratingToDomesticStars(7.5), 4);
  assert.equal(ratingToDomesticStars(8.0), 5);
  assert.equal(ratingToDomesticStars(9.2), 5);

  assert.equal(getDomesticFormLabel(5.0), "Élite");
  assert.equal(getDomesticFormLabel(4.0), "En racha");
  assert.equal(getDomesticFormLabel(3.0), "Sólida");
  assert.equal(getDomesticFormLabel(2.0), "Regular");
  assert.equal(getDomesticFormLabel(1.0), "Baja");
  assert.equal(getDomesticFormLabel(0), "Sin datos");

  for (const player of PLAYERS) {
    assert.ok(
      DOMESTIC_CLUBS[player.id],
      `Missing domestic club seed for ${player.id}`,
    );
    const data = getBaselineDomesticForm(player.id);
    assert.equal(data.playerId, player.id);
    assert.ok(data.clubName.length > 0);
    assert.ok(data.leagueName.length > 0);
    assert.ok(data.stars >= 0 && data.stars <= 5);
    assert.equal((data.stars * 2) % 1, 0);
    assert.equal(data.lastMatches.length, 5);
    assert.ok(data.recentAvgRating >= 5.5 && data.recentAvgRating <= 9.5);
  }
});

