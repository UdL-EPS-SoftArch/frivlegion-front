import type { AuthProvider } from "@/lib/authProvider";
import { GameService } from "./gameApi";
import { GameStateService } from "./gameStateApi";
import { ScoreService } from "./scoreApi";
import { Game } from "@/types/game";

export interface GameActivity {
    game: Game;
    /** Personal best in this game, if the player has any score. */
    bestScore: number | null;
    bestScoreAt?: string;
    /** Whether the player has saved progress for this game. */
    hasSavedState: boolean;
    stateUpdatedAt?: string;
    /** Most recent activity known for this game (state save or best score). */
    lastPlayedAt?: string;
}

export interface PlayerActivity {
    /** Games with a saved state or a score, newest first. */
    recentlyPlayed: GameActivity[];
    /** Games with a score, highest personal best first. */
    bestScores: GameActivity[];
}

function toTime(value?: string): number {
    if (!value) return 0;
    const time = new Date(value).getTime();
    return Number.isNaN(time) ? 0 : time;
}

function latest(...dates: (string | undefined)[]): string | undefined {
    return dates
        .filter((d): d is string => Boolean(d))
        .sort((a, b) => toTime(b) - toTime(a))[0];
}

/**
 * Builds the player's profile activity. Scores and game states only expose their
 * game as an association link, so the lookup goes game by game: the personal best
 * via findFirstByPlayerIdAndGameIdOrderByScoreValueDesc and the saved state via
 * the owner-scoped findMine.
 */
export class ProfileService {
    private games: GameService;
    private scores: ScoreService;
    private states: GameStateService;

    constructor(authProvider: AuthProvider) {
        this.games = new GameService(authProvider);
        this.scores = new ScoreService(authProvider);
        this.states = new GameStateService(authProvider);
    }

    async getActivity(playerId: number | string): Promise<PlayerActivity> {
        const games = await this.games.getGames();

        const perGame = await Promise.all(
            games.map(async (game): Promise<GameActivity | null> => {
                const [best, state] = await Promise.all([
                    this.scores.getPersonalBest(playerId, game.id),
                    this.states.findMine(game.id),
                ]);
                if (!best && !state) {
                    return null;
                }
                return {
                    game,
                    bestScore: best?.scoreValue ?? null,
                    bestScoreAt: best?.achievedAt,
                    hasSavedState: Boolean(state),
                    stateUpdatedAt: state?.updatedAt,
                    lastPlayedAt: latest(state?.updatedAt, best?.achievedAt),
                };
            })
        );

        const played = perGame.filter((a): a is GameActivity => a !== null);

        return {
            recentlyPlayed: [...played].sort(
                (a, b) => toTime(b.lastPlayedAt) - toTime(a.lastPlayedAt)
            ),
            bestScores: played
                .filter((a) => a.bestScore !== null)
                .sort((a, b) => (b.bestScore ?? 0) - (a.bestScore ?? 0)),
        };
    }
}
