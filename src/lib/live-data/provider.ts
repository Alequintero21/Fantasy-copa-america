import type { LeagueState, LiveMode, MatchFixture, SyncMeta } from "../../types/fantasy";

export interface SyncResult {
  fixtures: MatchFixture[];
  meta: SyncMeta;
}

export interface MatchDataProvider {
  getMode(): LiveMode;
  syncMatchday(
    league: LeagueState,
    options?: { forceRefresh?: boolean },
  ): Promise<SyncResult>;
}
