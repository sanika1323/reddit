export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
};

export type LeaderRow = { name: string; seconds: number };

/** The Reddit leaderboard: fastest end-to-end runs (from her first game to answering her telephone). */
export type LeaderboardResponse = {
  top: LeaderRow[];
  me: { rank: number; seconds: number } | null;
  /** the time recorded for the run that was just finished (null if none / not recorded) */
  recorded: number | null;
  escaped: number;
  trapped: number;
};
