import {
    getHal,
    getHalWithETag,
    mergeHal,
    patchHal,
    patchHalWithETag,
    postHal,
    postHalWithETag,
} from "./halClient";
import type { AuthProvider } from "@/lib/authProvider";
import { GameState } from "@/types/gameState";
import { serializeState } from "@/lib/gameBridge";
import {
    GameStateConflictError,
    isStaleSaveStatus,
    KnownVersion,
    needsLookup,
    resolveSaveTarget,
    SavedVersion,
} from "@/lib/gameStateVersion";

/** A saved state and the version this tab now holds of it. */
export type VersionedGameState = { state: GameState; version: SavedVersion };

/** After a save; version is undefined when the response had no self link (look it up next time). */
export type SavedGameState = { state: GameState; version: SavedVersion | undefined };

function statusOf(err: unknown): number | undefined {
    return (err as { status?: number })?.status;
}

export function getGameStateSelfUri(state: GameState): string {
    return (
        (typeof state.link === "function" && state.link("self")?.href) ||
        state._links?.self?.href ||
        state.uri ||
        (state.id !== undefined
            ? `/gameStates/${encodeURIComponent(String(state.id))}`
            : "")
    );
}

export class GameStateService {
    constructor(private authProvider?: AuthProvider) {}

    async findMine(gameId: string): Promise<GameState | null> {
        try {
            const resource = await getHal(
                `/gameStates/search/findMine?gameId=${encodeURIComponent(gameId)}`,
                this.authProvider
            );
            return mergeHal<GameState>(resource);
        } catch (err) {
            const status = (err as { status?: number })?.status;
            if (status === 404) {
                return null;
            }
            throw err;
        }
    }

    async createGameState(gameUri: string, payload: string): Promise<GameState> {
        const resource = await postHal(
            "/gameStates",
            {
                game: gameUri,
                payload,
            },
            this.authProvider
        );
        return mergeHal<GameState>(resource);
    }

    async updateGameState(selfUri: string, payload: string): Promise<GameState> {
        const resource = await patchHal(
            selfUri,
            {
                payload,
            },
            this.authProvider
        );
        return mergeHal<GameState>(resource);
    }

    /** Like findMine, plus the version (ETag) to send back when saving. */
    async findMineVersioned(gameId: string): Promise<VersionedGameState | null> {
        try {
            const { resource, eTag } = await getHalWithETag(
                `/gameStates/search/findMine?gameId=${encodeURIComponent(gameId)}`,
                this.authProvider
            );
            const state = mergeHal<GameState>(resource);
            const selfUri = getGameStateSelfUri(state);
            return selfUri ? { state, version: { selfUri, eTag } } : null;
        } catch (err) {
            if (statusOf(err) === 404) {
                return null;
            }
            throw err;
        }
    }

    /**
     * Creates or updates the player's state for a game. `known` is the version this tab last
     * loaded or saved (see KnownVersion): updates send its ETag in If-Match, so a save based
     * on outdated progress fails with GameStateConflictError instead of overwriting it.
     */
    async saveMine(
        gameId: string,
        gameUri: string,
        state: unknown,
        known?: KnownVersion
    ): Promise<SavedGameState> {
        const payload = serializeState(state);
        const found = needsLookup(known) ? await this.findMineVersioned(gameId) : null;
        const target = resolveSaveTarget(known, found?.version ?? null);
        if (target.kind === "conflict") {
            throw new GameStateConflictError();
        }
        try {
            const { resource, eTag } =
                target.kind === "create"
                    ? await postHalWithETag("/gameStates", { game: gameUri, payload }, this.authProvider)
                    : await patchHalWithETag(target.selfUri, { payload }, this.authProvider, target.ifMatch);
            const saved = mergeHal<GameState>(resource);
            const selfUri =
                getGameStateSelfUri(saved) || (target.kind === "update" ? target.selfUri : "");
            return { state: saved, version: selfUri ? { selfUri, eTag } : undefined };
        } catch (err) {
            if (isStaleSaveStatus(statusOf(err))) {
                throw new GameStateConflictError();
            }
            throw err;
        }
    }
}
