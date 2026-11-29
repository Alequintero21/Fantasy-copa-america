import { FantasyApp } from "../components/FantasyApp";
import { getSyncMeta } from "../lib/live-data/sync-service";
import {
  getLeagueState,
  sanitizeLeagueForClient,
} from "../lib/server/league-repo";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialLeague = await getLeagueState();
  const initialMeta = getSyncMeta(initialLeague.liveMode);

  return (
    <FantasyApp
      initialLeague={sanitizeLeagueForClient(initialLeague)}
      initialMeta={initialMeta}
    />
  );
}
