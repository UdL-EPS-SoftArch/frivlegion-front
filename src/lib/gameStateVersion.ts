/**
 * Optimistic locking for saved progress (API issue #62).
 * The API publishes the GameState version as an ETag; sending it back in If-Match makes a
 * save fail with 409 when another tab or device saved in between, instead of overwriting
 * newer progress. Kept free of imports so it can be unit tested with Node directly.
 */

/** The saved state this tab last loaded or saved: where it lives and which version it was. */
export type SavedVersion = {
    selfUri: string;
    /** ETag header value, e.g. `"3"`; null when the API did not expose it. */
    eTag: string | null;
};

/**
 * What this tab knows about the saved state:
 * - SavedVersion: it loaded or saved that version.
 * - null: it looked and there was no saved state.
 * - undefined: it never looked (e.g. the player logged in after the game loaded).
 */
export type KnownVersion = SavedVersion | null | undefined;

export type SaveTarget =
    | { kind: "create" }
    | { kind: "update"; selfUri: string; ifMatch: string | null }
    | { kind: "conflict" };

/** The version must be looked up first only when this tab never looked. */
export function needsLookup(known: KnownVersion): boolean {
    return known === undefined;
}

/**
 * Decides how to save, given what this tab knows and (when it had to look) what is stored now.
 */
export function resolveSaveTarget(known: KnownVersion, found: SavedVersion | null): SaveTarget {
    if (known) {
        return { kind: "update", selfUri: known.selfUri, ifMatch: known.eTag };
    }
    if (known === null) {
        // This tab saw no saved state, but there is one now: another tab or device created it.
        return found ? { kind: "conflict" } : { kind: "create" };
    }
    return found
        ? { kind: "update", selfUri: found.selfUri, ifMatch: found.eTag }
        : { kind: "create" };
}

/**
 * 409: the API rejected a stale If-Match, or a create raced with another tab's create.
 * 412: what an API without the #62 mapping answers for a stale If-Match.
 */
export function isStaleSaveStatus(status: number | undefined): boolean {
    return status === 409 || status === 412;
}

export class GameStateConflictError extends Error {
    readonly status = 409;

    constructor() {
        super(
            "Your progress was saved from another tab or device. Reload the game to continue from the latest save."
        );
        this.name = "GameStateConflictError";
    }
}
