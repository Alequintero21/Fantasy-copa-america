import { handleLiveAction } from "../../../../lib/live-data/sync-service";
import type { LiveMode } from "../../../../types/fantasy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type SyncAction =
  | "replay_start"
  | "replay_pause"
  | "replay_tick"
  | "replay_next_day"
  | "replay_reset"
  | "api_sync"
  | "set_mode"
  | "finalize_matchday";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: SyncAction;
      mode?: LiveMode;
    };

    if (!body.action) {
      return Response.json(
        { error: "Falta el campo action" },
        { status: 400 },
      );
    }

    const result = await handleLiveAction(body.action, body.mode);
    return Response.json(result);
  } catch {
    return Response.json(
      { error: "Error procesando la sincronización en vivo" },
      { status: 500 },
    );
  }
}
