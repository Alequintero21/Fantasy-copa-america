import {
  broadcastLeagueSnapshot,
  getSyncMeta,
} from "../../../../lib/live-data/sync-service";
import {
  mutateLeagueState,
  sanitizeLeagueForClient,
} from "../../../../lib/server/league-repo";
import type { MatchStatus, PlayerMatchStats } from "../../../../types/fantasy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface OverrideBody {
  fixtureId: string;
  action: "set_motm" | "toggle_outside_box" | "manual_match_update";
  playerId?: string;
  goalsOutsideBox?: number;
  homeScore?: number;
  awayScore?: number;
  minute?: number;
  status?: MatchStatus;
  wentToExtraTime?: boolean;
  playerStatPatch?: Partial<PlayerMatchStats>;
}

function createEmptyStats(playerId: string, fixtureId: string): PlayerMatchStats {
  return {
    playerId,
    fixtureId,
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
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as OverrideBody;

    const { league: saved, result } = await mutateLeagueState<{ notFound?: boolean }>(
      (league) => {
        const target = league.fixtures.find((f) => f.id === body.fixtureId);
        if (!target) {
          return { league, save: false, result: { notFound: true } };
        }

        const updatedFixtures = league.fixtures.map((fixture) => {
          if (fixture.id !== body.fixtureId) return fixture;

          if (body.action === "set_motm" && body.playerId) {
            const nextStats: Record<string, PlayerMatchStats> = {};
            for (const [pid, stat] of Object.entries(fixture.playerStats)) {
              nextStats[pid] = {
                ...stat,
                isMotm: pid === body.playerId,
              };
            }
            if (!nextStats[body.playerId]) {
              nextStats[body.playerId] = {
                ...createEmptyStats(body.playerId, fixture.id),
                isMotm: true,
              };
            }
            return {
              ...fixture,
              motmLockedByOverride: true,
              playerStats: nextStats,
            };
          }

          if (body.action === "toggle_outside_box" && body.playerId) {
            const currentStat = fixture.playerStats[body.playerId];
            if (!currentStat || currentStat.goals <= 0) return fixture;
            const nextOutside =
              typeof body.goalsOutsideBox === "number"
                ? Math.max(0, Math.min(currentStat.goals, body.goalsOutsideBox))
                : (currentStat.goalsOutsideBox + 1) % (currentStat.goals + 1);
            return {
              ...fixture,
              playerStats: {
                ...fixture.playerStats,
                [body.playerId]: {
                  ...currentStat,
                  goalsOutsideBox: nextOutside,
                },
              },
            };
          }

          if (body.action === "manual_match_update") {
            const nextStats = { ...fixture.playerStats };
            if (body.playerId && body.playerStatPatch) {
              const prev =
                nextStats[body.playerId] ??
                createEmptyStats(body.playerId, fixture.id);
              const merged = {
                ...prev,
                ...body.playerStatPatch,
              };
              merged.goalsOutsideBox = Math.max(
                0,
                Math.min(merged.goals, merged.goalsOutsideBox),
              );
              nextStats[body.playerId] = merged;
            }
            return {
              ...fixture,
              homeScore: body.homeScore ?? fixture.homeScore,
              awayScore: body.awayScore ?? fixture.awayScore,
              minute: body.minute ?? fixture.minute,
              status: body.status ?? fixture.status,
              wentToExtraTime: body.wentToExtraTime ?? fixture.wentToExtraTime,
              playerStats: nextStats,
            };
          }

          return fixture;
        });

        return {
          league: {
            ...league,
            fixtures: updatedFixtures,
          },
        };
      },
    );

    if (result?.notFound) {
      return Response.json(
        { error: "Partido no encontrado" },
        { status: 404 },
      );
    }

    broadcastLeagueSnapshot(saved, {
      lastSyncedAt: new Date().toISOString(),
      message: "Ajuste del Comisionado aplicado en vivo.",
    });

    return Response.json({
      league: sanitizeLeagueForClient(saved),
      meta: getSyncMeta(saved.liveMode),
    });
  } catch {
    return Response.json(
      { error: "No se pudo aplicar la edición del Comisionado" },
      { status: 500 },
    );
  }
}
