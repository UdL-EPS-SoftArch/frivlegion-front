"use client";

import React, { useEffect, useState } from "react";
import {
    LeaderboardEntry,
    ScoreService,
} from "@/api/scoreApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { useAuth } from "@/app/components/authentication";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface LeaderboardProps {
    gameId: string;
    refreshKey?: number;
}

function formatScoreDate(value?: string): string {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }
    return parsed.toLocaleDateString();
}

export default function Leaderboard({
    gameId,
    refreshKey = 0,
}: LeaderboardProps) {
    const { user } = useAuth();
    const currentUsername = user?.username ?? null;

    const [topScores, setTopScores] = useState<LeaderboardEntry[]>([]);
    const [personalBest, setPersonalBest] = useState<LeaderboardEntry | null>(
        null
    );
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;

        (async () => {
            if (!gameId) {
                if (mounted) {
                    setTopScores([]);
                    setPersonalBest(null);
                    setLoading(false);
                }
                return;
            }

            setLoading(true);
            setError(null);
            try {
                const service = new ScoreService(clientAuthProvider());
                const data = await service.getLeaderboard(
                    gameId,
                    currentUsername,
                    10
                );
                if (mounted) {
                    setTopScores(data.topScores);
                    setPersonalBest(data.personalBest);
                }
            } catch (err) {
                if (mounted) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Unable to load leaderboard"
                    );
                }
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        })();

        return () => {
            mounted = false;
        };
    }, [gameId, currentUsername, refreshKey]);

    const normalizedCurrent = currentUsername?.trim().toLowerCase() ?? "";
    const isPlayerInTopTen =
        Boolean(normalizedCurrent) &&
        topScores.some(
            (entry) =>
                entry.username.trim().toLowerCase() === normalizedCurrent
        );

    return (
        <Card
            data-testid="game-leaderboard"
            className="mt-8 bg-slate-900/80 border-cyan-500/25 text-slate-100"
        >
            <CardHeader className="flex flex-row items-center justify-between border-b border-slate-800 pb-4">
                <div>
                    <CardTitle className="text-xl font-extrabold text-white">
                        Top 10 Leaderboard
                    </CardTitle>
                    <p className="text-xs text-slate-400 mt-1">
                        Highest scores recorded for this minigame
                    </p>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-cyan-300">
                    Top 10
                </span>
            </CardHeader>

            <CardContent className="pt-4">
                {loading && (
                    <div
                        role="status"
                        className="py-8 text-center text-sm text-slate-400"
                    >
                        Loading leaderboard...
                    </div>
                )}

                {!loading && error && (
                    <div
                        role="alert"
                        className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200"
                    >
                        {error}
                    </div>
                )}

                {!loading && !error && topScores.length === 0 && (
                    <div
                        data-testid="leaderboard-empty"
                        className="py-8 text-center text-sm text-slate-400"
                    >
                        No scores recorded yet. Play a match to claim #1!
                    </div>
                )}

                {!loading && !error && topScores.length > 0 && (
                    <div className="overflow-x-auto">
                        <table
                            data-testid="leaderboard-table"
                            className="w-full text-left border-collapse"
                        >
                            <thead>
                                <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
                                    <th className="py-2.5 px-3">Rank</th>
                                    <th className="py-2.5 px-3">Player</th>
                                    <th className="py-2.5 px-3 text-right">
                                        Score
                                    </th>
                                    <th className="py-2.5 px-3 text-right">
                                        Date
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800/70 text-sm">
                                {topScores.map((entry) => {
                                    const isCurrentUser =
                                        Boolean(normalizedCurrent) &&
                                        entry.username
                                            .trim()
                                            .toLowerCase() ===
                                            normalizedCurrent;
                                    return (
                                        <tr
                                            key={String(
                                                entry.id ??
                                                    `${entry.rank}-${entry.username}`
                                            )}
                                            data-testid="leaderboard-row"
                                            data-highlighted={
                                                isCurrentUser ? "true" : "false"
                                            }
                                            className={
                                                isCurrentUser
                                                    ? "bg-cyan-500/15 text-cyan-200 font-bold"
                                                    : "text-slate-200 hover:bg-slate-800/40"
                                            }
                                        >
                                            <td className="py-3 px-3 font-mono text-xs">
                                                #{entry.rank}
                                            </td>
                                            <td className="py-3 px-3 flex items-center gap-2">
                                                <span>{entry.username}</span>
                                                {isCurrentUser && (
                                                    <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-cyan-400 text-slate-950">
                                                        You
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3 px-3 text-right font-mono font-bold text-cyan-300">
                                                {entry.scoreValue}
                                            </td>
                                            <td className="py-3 px-3 text-right text-xs text-slate-400">
                                                {formatScoreDate(
                                                    entry.achievedAt
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>

                        {!isPlayerInTopTen && personalBest && (
                            <div
                                data-testid="leaderboard-personal-best"
                                className="mt-4 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-4 py-3 flex items-center justify-between text-sm"
                            >
                                <div className="flex items-center gap-3">
                                    <span className="font-mono text-xs font-bold text-cyan-300">
                                        #{personalBest.rank}
                                    </span>
                                    <span className="font-bold text-white">
                                        Your Personal Best (
                                        {personalBest.username})
                                    </span>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className="font-mono font-extrabold text-cyan-300">
                                        {personalBest.scoreValue} pts
                                    </span>
                                    <span className="text-xs text-slate-400">
                                        {formatScoreDate(
                                            personalBest.achievedAt
                                        )}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
