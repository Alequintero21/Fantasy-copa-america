import {
  getSyncMeta,
  subscribeToLiveUpdates,
} from "../../../../lib/live-data/sync-service";
import {
  getLeagueState,
  sanitizeLeagueForClient,
} from "../../../../lib/server/league-repo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const encoder = new TextEncoder();
  const initialLeague = await getLeagueState();
  const initialMeta = getSyncMeta(initialLeague.liveMode);

  let cleanup: (() => void) | null = null;
  let heartbeat: ReturnType<typeof setInterval> | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (chunk: string) => {
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          // Stream cerrado
        }
      };

      // Enviar snapshot inicial inmediatamente
      const initPayload = JSON.stringify({
        league: sanitizeLeagueForClient(initialLeague),
        meta: initialMeta,
      });
      send(`event: update\ndata: ${initPayload}\n\n`);

      cleanup = subscribeToLiveUpdates((sseFrame) => {
        send(sseFrame);
      });

      heartbeat = setInterval(() => {
        send(`: ping ${Date.now()}\n\n`);
      }, 25_000);

      request.signal.addEventListener("abort", () => {
        if (heartbeat) clearInterval(heartbeat);
        if (cleanup) cleanup();
        try {
          controller.close();
        } catch {
          // Ignorar si ya esta cerrado
        }
      });
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      if (cleanup) cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
