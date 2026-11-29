import assert from "node:assert/strict";
import test from "node:test";
import { createDefaultLeagueState, PLAYER_MAP } from "../../data/copa-america";
import {
  applyAutoSubstitutions,
  calculatePlayerMatchPoints,
  calculateSquadMetrics,
  canAddPlayerToSquad,
  commitTransferDraft,
  evaluateTransferDraft,
  finalizeMatchday,
  swapStarterWithBench,
  switchCaptain,
} from "../fantasy-logic";
import { mapApiFootballFixtureToMatchFixture } from "../live-data/mapper";
import { advanceReplayDaySlot, tickReplayLeague } from "../live-data/mock-replay";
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
