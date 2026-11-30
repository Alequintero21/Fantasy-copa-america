import { fetchDomesticFormForPlayer } from "../../../../../lib/server/domestic-form-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ playerId: string }> },
) {
  const { playerId } = await context.params;
  const url = new URL(request.url);
  const forceRefresh = url.searchParams.get("refresh") === "1";

  const domesticForm = await fetchDomesticFormForPlayer(playerId, {
    forceRefresh,
  });

  if (!domesticForm) {
    return Response.json(
      { error: "Jugador no encontrado" },
      { status: 404 },
    );
  }

  return Response.json({ domesticForm });
}
