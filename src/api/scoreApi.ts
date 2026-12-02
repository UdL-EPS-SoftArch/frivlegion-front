import { getHal, mergeHal, mergeHalArray, postHal } from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import { Score } from "@/types/score";
import { User } from "@/types/user";

export interface LeaderboardEntry {
    id?: number | string;
    rank: number;
    username: string;
    playerUri?: string;
    scoreValue: number;
    achievedAt?: string;
}

export interface LeaderboardData {
    topScores: LeaderboardEntry[];
    personalBest: LeaderboardEntry | null;
}

function getPlayerHref(score: Score): string {
    return (
        (typeof score.link === "function" && score.link("player")?.href) ||
        score._links?.player?.href ||
        (typeof score.player === "string" ? score.player : "")
    );
}

export class ScoreService {
    constructor(private authProvider?: AuthProvider) {}

    async submitScore(gameUri: string, scoreValue: number): Promise<Score> {
        const resource = await postHal(
            "/scores",
            {
                game: gameUri,
                scoreValue,
            },
            this.authProvider
        );
        return mergeHal<Score>(resource);
    }

    async getScoresByGameId(gameId: string): Promise<Score[]> {
        const resource = await getHal(
            `/scores/search/findByGameIdOrderByScoreValueDesc?gameId=${encodeURIComponent(gameId)}`,
            this.authProvider
        );
        const embedded = resource.embeddedArray("scores") || [];
        return mergeHalArray<Score>(embedded);
    }

    async getLeaderboard(
        gameId: string,
        currentUsername?: string | null,
        limit: number = 10
    ): Promise<LeaderboardData> {
        const scores = await this.getScoresByGameId(gameId);
        const sortedScores = [...scores].sort(
            (a, b) => (b.scoreValue ?? 0) - (a.scoreValue ?? 0)
        );

        const uniquePlayerHrefs = Array.from(
            new Set(sortedScores.map(getPlayerHref).filter(Boolean))
        );

        const usernameByHref = new Map<string, string>();
        await Promise.all(
            uniquePlayerHrefs.map(async (href) => {
                try {
                    const playerRes = await getHal(href, this.authProvider);
                    const player = mergeHal<User>(playerRes);
                    if (player?.username) {
                        usernameByHref.set(href, player.username);
                    }
                } catch {
                    // Fallback to URI suffix if public profile fetch fails
                }
            })
        );

        const entries: LeaderboardEntry[] = sortedScores.map((score, idx) => {
            const playerHref = getPlayerHref(score);
            const fallbackName = playerHref
                ? `Player #${playerHref.split("/").filter(Boolean).pop() || idx + 1}`
                : `Player #${idx + 1}`;
            const resolvedUsername =
                (playerHref && usernameByHref.get(playerHref)) || fallbackName;

            return {
                id: score.id ?? score.uri ?? `${idx}-${score.scoreValue}`,
                rank: idx + 1,
                username: resolvedUsername,
                playerUri: playerHref || undefined,
                scoreValue: score.scoreValue,
                achievedAt: score.achievedAt,
            };
        });

        const topScores = entries.slice(0, limit);
        const normalizedCurrent = currentUsername?.trim().toLowerCase();
        const personalBest = normalizedCurrent
            ? entries.find(
                  (entry) =>
                      entry.username.trim().toLowerCase() === normalizedCurrent
              ) ?? null
            : null;

        return {
            topScores,
            personalBest,
        };
    }
}
