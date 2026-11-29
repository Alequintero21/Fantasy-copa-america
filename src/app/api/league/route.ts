import { broadcastLeagueSnapshot, getSyncMeta } from "../../../lib/live-data/sync-service";
import { getLeagueState, saveLeagueState } from "../../../lib/server/league-repo";
import type { LeagueState } from "../../../types/fantasy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const league = await getLeagueState();
  return Response.json({
    league,
    meta: getSyncMeta(league.liveMode),
  });
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as { league?: LeagueState };
    if (
      !body.league ||
      body.league.version !== 2 ||
      !Array.isArray(body.league.managers) ||
      !Array.isArray(body.league.fixtures)
    ) {
      return Response.json(
        { error: "Payload de liga inválido" },
        { status: 400 },
      );
    }

    const saved = await saveLeagueState(body.league);
    broadcastLeagueSnapshot(saved);
    return Response.json({
      league: saved,
      meta: getSyncMeta(saved.liveMode),
    });
  } catch {
    return Response.json(
      { error: "No se pudo guardar el estado de la liga" },
      { status: 500 },
    );
  }
}
