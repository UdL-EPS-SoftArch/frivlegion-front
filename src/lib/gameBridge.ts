/**
 * Pure logic of the bridge between a minigame (running in an iframe) and the platform.
 *
 * The minigame never talks to the API: it posts messages to the parent page through
 * `public/minigames/frivlegion-sdk.js`, and the page (GameContainer) turns them into API calls
 * with the player's token. This module decides what each message means; it has no React and no
 * network code, so it can be unit-tested with `node --test` (tests/unit/gameBridge.test.mjs).
 * Keep it free of imports: the unit tests load this file directly.
 */

export const BRIDGE_MESSAGES = {
    /** game → page: `{ gameId, score }`, a finished run to store as a score. */
    SCORE: "FRIVLEGION_SCORE",
    /** game → page: `{ gameId, state }`, progress to save. */
    SAVE_STATE: "FRIVLEGION_SAVE_STATE",
    /** page → game: `{ state }`, the saved progress. game → page: a request to (re)send it. */
    LOAD_STATE: "FRIVLEGION_LOAD_STATE",
} as const;

export type BridgeAction =
    | { kind: "score"; score: number }
    | { kind: "saveState"; state: unknown }
    | { kind: "loadState" }
    | { kind: "ignore"; reason: string };

export type BridgeMessageEvent = {
    origin: string;
    source: unknown;
    data: unknown;
};

export type BridgeContext = {
    /** Origin the minigames are served from (the page's own origin). */
    expectedOrigin: string;
    /** The iframe's window: only messages from it are accepted. */
    expectedSource: unknown;
    /** Id (slug) of the game the page is showing. */
    gameId: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validates a `message` event and says what to do with it.
 * - Only messages from the game's own iframe (`source`) and origin are accepted: other windows
 *   of the same origin (the page itself, other frames, extensions) are ignored.
 * - The game id always comes from the page, never from the message: a message that names
 *   another game is ignored, so a minigame cannot post scores to another game's leaderboard.
 */
export function parseBridgeMessage(
    event: BridgeMessageEvent,
    context: BridgeContext
): BridgeAction {
    if (event.origin !== context.expectedOrigin) {
        return { kind: "ignore", reason: "unexpected origin" };
    }
    if (!context.expectedSource || event.source !== context.expectedSource) {
        return { kind: "ignore", reason: "not sent by the game iframe" };
    }
    if (!isRecord(event.data) || typeof event.data.type !== "string") {
        return { kind: "ignore", reason: "not a bridge message" };
    }

    const { type } = event.data;
    // The SDK wraps the fields in `data`; accept them at the top level too.
    const payload = isRecord(event.data.data) ? event.data.data : event.data;

    if (
        typeof payload.gameId === "string" &&
        payload.gameId !== "" &&
        payload.gameId !== context.gameId
    ) {
        return { kind: "ignore", reason: `message for another game (${payload.gameId})` };
    }

    switch (type) {
        case BRIDGE_MESSAGES.SCORE: {
            const raw = payload.score ?? payload.scoreValue;
            const score = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
            // The API stores scoreValue as a non-negative Integer.
            if (typeof score !== "number" || !Number.isInteger(score) || score < 0) {
                return { kind: "ignore", reason: "score must be a non-negative integer" };
            }
            return { kind: "score", score };
        }
        case BRIDGE_MESSAGES.SAVE_STATE: {
            const state = "state" in payload ? payload.state : payload.payload;
            if (state === undefined) {
                return { kind: "ignore", reason: "no state to save" };
            }
            return { kind: "saveState", state };
        }
        case BRIDGE_MESSAGES.LOAD_STATE:
            return { kind: "loadState" };
        default:
            return { kind: "ignore", reason: `unknown message type ${type}` };
    }
}

/** The message the page posts to the game with its saved progress. */
export function loadStateMessage(state: unknown) {
    return { type: BRIDGE_MESSAGES.LOAD_STATE, data: { state } };
}

/** GameState.payload is a string column: store the game's state as JSON. */
export function serializeState(state: unknown): string {
    return typeof state === "string" ? state : JSON.stringify(state);
}

/** Reads a stored payload back. Throws on a payload that is not valid JSON. */
export function parseSavedPayload(payload: string): unknown {
    return JSON.parse(payload);
}

/**
 * Absolute URI of a game for the API (`{"game": "http://host/games/{id}"}`): the game's HAL
 * self link when there is one, otherwise `apiBaseUrl + /games/{id}`.
 */
export function gameApiUri(
    selfHref: string | undefined,
    gameId: string,
    apiBaseUrl: string
): string {
    if (selfHref && /^https?:\/\//.test(selfHref)) {
        return selfHref;
    }
    const base = apiBaseUrl.replace(/\/+$/, "");
    const path = selfHref && selfHref.startsWith("/") ? selfHref : `/games/${encodeURIComponent(gameId)}`;
    return `${base}${path}`;
}
