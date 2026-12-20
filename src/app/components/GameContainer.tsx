"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ScoreService } from "@/api/scoreApi";
import { GameStateService } from "@/api/gameStateApi";
import { API_BASE_URL } from "@/api/halClient";
import { useAuth } from "@/app/components/authentication";
import { clientAuthProvider, getStoredToken } from "@/lib/authProvider";
import {
    gameApiUri,
    loadStateMessage,
    parseBridgeMessage,
    parseSavedPayload,
} from "@/lib/gameBridge";
import { GameStateConflictError, KnownVersion } from "@/lib/gameStateVersion";
import { Game } from "@/types/game";

type Notice = { tone: "error" | "info"; text: string };

type GameContainerProps = {
    game: Game;
    /** Wrapper element, so the page can put the game in fullscreen. */
    containerRef?: React.Ref<HTMLDivElement>;
    /** Called after a score has been stored by the API. */
    onScoreSaved?: (score: number) => void;
};

function errorText(err: unknown): string {
    return err instanceof Error ? err.message : String(err);
}

/**
 * Runs a minigame in an iframe and bridges it to the API (issue #8).
 * The game posts FRIVLEGION_* messages through public/minigames/frivlegion-sdk.js; this
 * component validates them (src/lib/gameBridge.ts) and turns them into API calls with the
 * player's token, which the game never sees. Failures are shown to the player.
 */
export default function GameContainer({ game, containerRef, onScoreSaved }: GameContainerProps) {
    const { isAuthenticated } = useAuth();
    const iframeRef = useRef<HTMLIFrameElement | null>(null);
    const [iframeLoaded, setIframeLoaded] = useState(false);
    const [notice, setNotice] = useState<Notice | null>(null);

    const gameId = game.id;
    const selfHref =
        (typeof game.link === "function" && game.link("self")?.href) ||
        game._links?.self?.href ||
        game.uri;
    const gameUri = gameApiUri(selfHref, gameId, API_BASE_URL);
    const isLoggedIn = () => isAuthenticated || Boolean(getStoredToken());

    // Version (ETag) of the saved state this tab last loaded or saved. Saves send it back in
    // If-Match, so progress saved meanwhile from another tab or device is not overwritten.
    const versionRef = useRef<KnownVersion>(undefined);
    // Set after a conflicting save: stop saving until the game loads the latest state again.
    const conflictRef = useRef(false);

    // --- FRIVLEGION_LOAD_STATE: send the saved progress to the game -------------------------
    const stateSentRef = useRef(false);

    const sendSavedState = useCallback(async () => {
        const target = iframeRef.current?.contentWindow;
        if (!target) return;
        try {
            const found = await new GameStateService(clientAuthProvider()).findMineVersioned(gameId);
            // From here on, this tab's saves are based on what the game is about to receive.
            versionRef.current = found ? found.version : null;
            conflictRef.current = false;
            const saved = found?.state;
            if (!saved?.payload) return; // nothing saved yet
            let state: unknown;
            try {
                state = parseSavedPayload(saved.payload);
            } catch {
                setNotice({ tone: "error", text: "Your saved progress could not be read." });
                return;
            }
            target.postMessage(loadStateMessage(state), window.location.origin);
        } catch (err) {
            setNotice({
                tone: "error",
                text: `Could not load your saved progress: ${errorText(err)}`,
            });
        }
    }, [gameId]);

    // Send it once per iframe load, as soon as both the iframe and the session are ready.
    useEffect(() => {
        if (iframeLoaded && (isAuthenticated || getStoredToken()) && !stateSentRef.current) {
            stateSentRef.current = true;
            void sendSavedState();
        }
    }, [iframeLoaded, isAuthenticated, sendSavedState]);

    const handleIframeLoad = () => {
        stateSentRef.current = false;
        setIframeLoaded(true);
    };

    // --- FRIVLEGION_SAVE_STATE: one save at a time, keeping only the latest state ------------
    // saveMine creates or updates the state (looking it up first if this tab has no version
    // yet). Two overlapping saves of a new game would both create one, and the second would
    // hit the one-state-per-game rule; overlapping updates would conflict on the version.
    const savingRef = useRef(false);
    const pendingStateRef = useRef<{ state: unknown } | null>(null);

    const flushSaves = useCallback(async () => {
        if (savingRef.current) return;
        savingRef.current = true;
        try {
            while (pendingStateRef.current) {
                const { state } = pendingStateRef.current;
                pendingStateRef.current = null;
                if (conflictRef.current) continue;
                try {
                    const saved = await new GameStateService(clientAuthProvider()).saveMine(
                        gameId,
                        gameUri,
                        state,
                        versionRef.current
                    );
                    versionRef.current = saved.version;
                } catch (err) {
                    if (err instanceof GameStateConflictError) {
                        conflictRef.current = true;
                        setNotice({ tone: "error", text: err.message });
                        continue;
                    }
                    setNotice({
                        tone: "error",
                        text: `Could not save your progress: ${errorText(err)}`,
                    });
                }
            }
        } finally {
            savingRef.current = false;
        }
    }, [gameId, gameUri]);

    // --- FRIVLEGION_SCORE --------------------------------------------------------------------
    const submitScore = useCallback(
        async (score: number) => {
            try {
                await new ScoreService(clientAuthProvider()).submitScore(gameUri, score);
                onScoreSaved?.(score);
            } catch (err) {
                setNotice({
                    tone: "error",
                    text: `Could not save your score (${score}): ${errorText(err)}`,
                });
            }
        },
        [gameUri, onScoreSaved]
    );

    // --- Message listener ----------------------------------------------------------------------
    // Keep the latest handlers in a ref so the listener is registered only once.
    const handlersRef = useRef({ submitScore, flushSaves, sendSavedState, isLoggedIn });
    useEffect(() => {
        handlersRef.current = { submitScore, flushSaves, sendSavedState, isLoggedIn };
    });

    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            const action = parseBridgeMessage(event, {
                expectedOrigin: window.location.origin,
                expectedSource: iframeRef.current?.contentWindow ?? null,
                gameId,
            });
            if (action.kind === "ignore") return;

            const handlers = handlersRef.current;
            if (!handlers.isLoggedIn()) {
                setNotice({ tone: "info", text: "Log in to save your scores and progress." });
                return;
            }
            if (action.kind === "score") {
                void handlers.submitScore(action.score);
            } else if (action.kind === "saveState") {
                pendingStateRef.current = { state: action.state };
                void handlers.flushSaves();
            } else if (action.kind === "loadState") {
                void handlers.sendSavedState();
            }
        };
        window.addEventListener("message", handleMessage);
        return () => window.removeEventListener("message", handleMessage);
    }, [gameId]);

    return (
        <div className="flex flex-col gap-3">
            {notice && (
                <div
                    data-testid="game-bridge-notice"
                    data-tone={notice.tone}
                    role={notice.tone === "error" ? "alert" : "status"}
                    className={
                        notice.tone === "error"
                            ? "rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-sm font-semibold text-rose-200 flex items-center justify-between"
                            : "rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-sm font-semibold text-cyan-200 flex items-center justify-between"
                    }
                >
                    <span>{notice.text}</span>
                    <button
                        type="button"
                        onClick={() => setNotice(null)}
                        aria-label="Dismiss message"
                        className="text-xs opacity-80 hover:opacity-100 ml-4"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            <div
                ref={containerRef}
                className="relative w-full rounded-2xl border border-cyan-500/30 bg-slate-950 p-3 shadow-xl flex flex-col"
            >
                <iframe
                    ref={iframeRef}
                    title={game.title || `Minigame ${gameId}`}
                    src={game.gameUrl || `/minigames/${encodeURIComponent(gameId)}/index.html`}
                    onLoad={handleIframeLoad}
                    sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                    allowFullScreen
                    // Fixed 640 px on the page. flex-1 only in fullscreen (where the container
                    // takes the whole screen): on the page it would override the height and
                    // collapse the iframe to the browser default of 150 px (issue #30).
                    className="w-full h-[640px] rounded-xl border-0 bg-slate-950 [:fullscreen>&]:h-auto [:fullscreen>&]:flex-1"
                />
            </div>
        </div>
    );
}
