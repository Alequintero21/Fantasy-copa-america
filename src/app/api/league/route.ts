import { FREE_TRANSFERS_BY_MATCHDAY } from "../../../data/copa-america";
import {
  activateManagerChip,
  autoCompleteSquad15,
  buildNextMatchdayFixtures,
  commitTransferDraft,
  getActiveTeamCodes,
  hasMatchdayStarted,
  reorderBench,
  setViceCaptain,
  swapStarterWithBench,
  switchCaptain,
} from "../../../lib/fantasy-logic";
import {
  broadcastLeagueSnapshot,
  getSyncMeta,
} from "../../../lib/live-data/sync-service";
import {
  getLeagueState,
  isValidLeagueState,
  mutateLeagueState,
  sanitizeLeagueForClient,
} from "../../../lib/server/league-repo";
import type { ChipType, LeagueState, ManagerTeam } from "../../../types/fantasy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ACCENT_PALETTE = [
  "#0a1d42",
  "#0f8a52",
  "#d99f1b",
  "#2563eb",
  "#c83232",
  "#7c3aed",
];

type LeagueActionBody =
  | { action: "verify_pin"; managerId: string; pin: string }
  | {
      action: "commit_transfers";
      managerId: string;
      starterIds: string[];
      benchIds: string[];
      captainId: string | null;
      viceCaptainId?: string | null;
    }
  | {
      action: "swap_players";
      managerId: string;
      starterId: string;
      benchId: string;
    }
  | { action: "switch_captain"; managerId: string; playerId: string }
  | { action: "set_vice_captain"; managerId: string; playerId: string }
  | {
      action: "reorder_bench";
      managerId: string;
      fromIndex: number;
      toIndex: number;
    }
  | { action: "activate_chip"; managerId: string; chip: ChipType }
  | { action: "rename_team"; managerId: string; teamName: string }
  | { action: "rename_league"; leagueName: string }
  | {
      action: "update_settings";
      allowOutsideBoxBonus?: boolean;
      includeThirdPlace?: boolean;
    }
  | {
      action: "add_manager";
      managerName: string;
      teamName: string;
      pin?: string;
    }
  | { action: "remove_manager"; managerId: string; pin?: string }
  | { action: "import_league"; league: LeagueState };

class ActionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function GET() {
  const league = await getLeagueState();
  return Response.json({
    league: sanitizeLeagueForClient(league),
    meta: getSyncMeta(league.liveMode),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as LeagueActionBody;
    if (!body || typeof body !== "object" || !("action" in body)) {
      return Response.json({ error: "Acción inválida" }, { status: 400 });
    }

    if (body.action === "verify_pin") {
      const league = await getLeagueState();
      const target = league.managers.find((m) => m.id === body.managerId);
      if (!target) {
        return Response.json({ error: "DT no encontrado" }, { status: 404 });
      }
      const ok = !target.pin || target.pin === String(body.pin ?? "").trim();
      return Response.json({ ok });
    }

    const { league: updated, result } = await mutateLeagueState<{
      nextActiveManagerId?: string;
      broadcast?: boolean;
    }>((current) => {
      if (body.action === "import_league") {
        if (!isValidLeagueState(body.league)) {
          throw new ActionError(
            "El archivo JSON no tiene un formato válido de liga.",
            400,
          );
        }
        return {
          league: body.league,
          result: {
            nextActiveManagerId: body.league.managers[0]?.id,
            broadcast: true,
          },
        };
      }

      if (body.action === "rename_league") {
        const clean = body.leagueName?.trim().slice(0, 40);
        if (!clean) {
          throw new ActionError("El nombre de la liga no puede estar vacío.");
        }
        return {
          league: { ...current, leagueName: clean },
          result: { broadcast: true },
        };
      }

      if (body.action === "update_settings") {
        const nextIncludeThird =
          typeof body.includeThirdPlace === "boolean"
            ? body.includeThirdPlace
            : current.includeThirdPlace ?? true;
        const nextAllowOutside =
          typeof body.allowOutsideBoxBonus === "boolean"
            ? body.allowOutsideBoxBonus
            : current.allowOutsideBoxBonus;

        let nextFixtures = current.fixtures;
        if (
          typeof body.includeThirdPlace === "boolean" &&
          current.currentMatchday === 6 &&
          !hasMatchdayStarted(current.fixtures)
        ) {
          nextFixtures = buildNextMatchdayFixtures(6, nextIncludeThird);
        }

        return {
          league: {
            ...current,
            allowOutsideBoxBonus: nextAllowOutside,
            includeThirdPlace: nextIncludeThird,
            fixtures: nextFixtures,
          },
          result: { broadcast: true },
        };
      }

      if (body.action === "add_manager") {
        const cleanManager = body.managerName?.trim().slice(0, 24);
        const cleanTeam = body.teamName?.trim().slice(0, 28);
        if (!cleanManager || !cleanTeam) {
          throw new ActionError("Completa el nombre del DT y del equipo.");
        }

        const activeTeams = getActiveTeamCodes(current.fixtures);
        const completed = autoCompleteSquad15(
          [],
          "4-3-3",
          current.stage,
          null,
          activeTeams,
        );
        const rule = FREE_TRANSFERS_BY_MATCHDAY[current.currentMatchday] ?? 2;
        const initialFreeTransfers = rule === "unlimited" ? 99 : rule;
        const cleanPin = body.pin?.replace(/\D/g, "").slice(0, 4);
        const id = `dt-${Date.now()}`;

        const newManager: ManagerTeam = {
          id,
          managerName: cleanManager,
          teamName: cleanTeam,
          pin: cleanPin || undefined,
          accentColor:
            ACCENT_PALETTE[current.managers.length % ACCENT_PALETTE.length],
          formation: completed.formation,
          starterIds: completed.starterIds,
          benchIds: completed.benchIds,
          captainId: completed.captainId,
          viceCaptainId: completed.viceCaptainId,
          freeTransfers: initialFreeTransfers,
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

        return {
          league: {
            ...current,
            managers: [...current.managers, newManager],
          },
          result: { nextActiveManagerId: id, broadcast: true },
        };
      }

      if (body.action === "remove_manager") {
        if (current.managers.length <= 1) {
          throw new ActionError("Debe quedar al menos un equipo en la liga.");
        }
        const target = current.managers.find((m) => m.id === body.managerId);
        if (!target) {
          throw new ActionError("DT no encontrado.", 404);
        }
        if (target.pin && target.pin !== String(body.pin ?? "").trim()) {
          throw new ActionError(
            "PIN incorrecto para eliminar este equipo.",
            403,
          );
        }
        const remaining = current.managers.filter(
          (m) => m.id !== body.managerId,
        );
        return {
          league: { ...current, managers: remaining },
          result: { nextActiveManagerId: remaining[0]?.id, broadcast: true },
        };
      }

      // Acciones sobre un manager específico
      const targetIndex = current.managers.findIndex(
        (m) => m.id === body.managerId,
      );
      if (targetIndex === -1) {
        throw new ActionError("DT no encontrado.", 404);
      }
      const target = current.managers[targetIndex];

      if (body.action === "rename_team") {
        const clean = body.teamName?.trim().slice(0, 28);
        if (!clean) {
          throw new ActionError("El nombre del equipo no puede estar vacío.");
        }
        const nextManagers = [...current.managers];
        nextManagers[targetIndex] = { ...target, teamName: clean };
        return {
          league: { ...current, managers: nextManagers },
          result: { broadcast: true },
        };
      }

      if (current.tournamentCompleted) {
        throw new ActionError("El torneo ya finalizó.");
      }

      let res: { ok: boolean; manager: ManagerTeam; reason?: string };
      if (body.action === "commit_transfers") {
        res = commitTransferDraft(
          target,
          body.starterIds,
          body.benchIds,
          body.captainId,
          current,
          body.viceCaptainId,
        );
      } else if (body.action === "swap_players") {
        res = swapStarterWithBench(
          target,
          body.starterId,
          body.benchId,
          current.fixtures,
        );
      } else if (body.action === "switch_captain") {
        res = switchCaptain(target, body.playerId, current.fixtures);
      } else if (body.action === "set_vice_captain") {
        res = setViceCaptain(target, body.playerId, current.fixtures);
      } else if (body.action === "reorder_bench") {
        res = reorderBench(
          target,
          body.fromIndex,
          body.toIndex,
          current.fixtures,
        );
      } else if (body.action === "activate_chip") {
        res = activateManagerChip(target, body.chip, current);
      } else {
        throw new ActionError("Acción no soportada.");
      }

      if (!res.ok) {
        throw new ActionError(res.reason ?? "No se pudo aplicar la acción.");
      }

      const nextManagers = [...current.managers];
      nextManagers[targetIndex] = res.manager;
      return {
        league: { ...current, managers: nextManagers },
        result: { broadcast: true },
      };
    });

    if (result?.broadcast) {
      broadcastLeagueSnapshot(updated);
    }

    return Response.json({
      league: sanitizeLeagueForClient(updated),
      meta: getSyncMeta(updated.liveMode),
      nextActiveManagerId: result?.nextActiveManagerId,
    });
  } catch (err) {
    if (err instanceof ActionError) {
      return Response.json({ error: err.message }, { status: err.status });
    }
    return Response.json(
      { error: "No se pudo procesar la acción de la liga" },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as { league?: LeagueState };
    if (!isValidLeagueState(body.league)) {
      return Response.json(
        { error: "Payload de liga inválido" },
        { status: 400 },
      );
    }

    const { league: saved } = await mutateLeagueState((current) => {
      // Conservar PINs existentes del servidor si el payload vino saneado
      const pinById = new Map(
        current.managers.map((m) => [m.id, m.pin] as const),
      );
      const mergedManagers = body.league!.managers.map((m) => ({
        ...m,
        pin: m.pin ?? pinById.get(m.id),
      }));
      return {
        league: {
          ...body.league!,
          managers: mergedManagers,
        },
      };
    });

    broadcastLeagueSnapshot(saved);
    return Response.json({
      league: sanitizeLeagueForClient(saved),
      meta: getSyncMeta(saved.liveMode),
    });
  } catch {
    return Response.json(
      { error: "No se pudo guardar el estado de la liga" },
      { status: 500 },
    );
  }
}
