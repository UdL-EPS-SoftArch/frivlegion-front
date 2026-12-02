"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/components/authentication";
import { PlayerActivity, ProfileService } from "@/api/profileApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AccountSettings from "./AccountSettings";

function formatDate(value?: string): string {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

function DetailTile({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
            <div className="text-xs uppercase tracking-wider text-slate-500">
                {label}
            </div>
            <div className="text-base font-bold text-white mt-1">{value}</div>
        </div>
    );
}

export default function ProfilePage() {
    const { user, roles, isAuthenticated, isLoading } = useAuth();
    const router = useRouter();
    const [activity, setActivity] = useState<PlayerActivity | null>(null);
    const [activityError, setActivityError] = useState<string | null>(null);
    // Where to go once there is no session: the login page, or home after deleting the account.
    const [signedOutPath, setSignedOutPath] = useState("/login");

    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            router.replace(signedOutPath);
        }
    }, [isLoading, isAuthenticated, router, signedOutPath]);

    const playerId = user?.id;

    useEffect(() => {
        if (playerId === undefined) return;
        let mounted = true;
        new ProfileService(clientAuthProvider())
            .getActivity(playerId)
            .then((result) => {
                if (mounted) setActivity(result);
            })
            .catch((err) => {
                if (mounted) {
                    setActivityError(
                        err instanceof Error
                            ? err.message
                            : "Could not load your activity"
                    );
                }
            });
        return () => {
            mounted = false;
        };
    }, [playerId]);

    if (isLoading) {
        return (
            <main className="max-w-4xl mx-auto px-6 py-12">
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-10 text-center text-slate-400">
                    Loading your profile...
                </div>
            </main>
        );
    }

    if (!user) {
        return null;
    }

    const activityPlaceholder = activityError ? (
        <p role="alert" className="text-sm text-rose-300">
            {activityError}
        </p>
    ) : (
        <p className="text-sm text-slate-400">Loading...</p>
    );

    return (
        <main className="max-w-4xl mx-auto px-6 py-10 grid gap-6">
            <div>
                <h1 className="text-3xl font-extrabold text-white">
                    {user.username}
                </h1>
                <p className="text-sm text-slate-400 mt-1">
                    Your account, progress and personal records.
                </p>
            </div>

            <Card className="bg-slate-900/80 border-cyan-500/25 text-slate-100">
                <CardHeader>
                    <CardTitle className="text-lg text-cyan-400">
                        Account Details
                    </CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <DetailTile label="Username" value={user.username} />
                    <DetailTile label="Email" value={user.email ?? "—"} />
                    <DetailTile
                        label="Roles"
                        value={roles.length > 0 ? roles.join(", ") : "ROLE_USER"}
                    />
                    <DetailTile
                        label="Member Since"
                        value={formatDate(user.createdAt)}
                    />
                </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card
                    className="bg-slate-900/80 border-cyan-500/25 text-slate-100"
                    data-testid="recently-played"
                >
                    <CardHeader>
                        <CardTitle className="text-lg text-cyan-400">
                            Recently played
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {!activity ? (
                            activityPlaceholder
                        ) : activity.recentlyPlayed.length === 0 ? (
                            <p className="text-sm text-slate-400">
                                You have not played any game yet.{" "}
                                <Link
                                    href="/"
                                    className="text-cyan-400 hover:underline"
                                >
                                    Browse the catalog
                                </Link>
                            </p>
                        ) : (
                            <ul className="grid gap-2">
                                {activity.recentlyPlayed.map((entry) => (
                                    <li
                                        key={entry.game.id}
                                        data-testid="recently-played-item"
                                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-4 py-3"
                                    >
                                        <div>
                                            <Link
                                                href={`/games/${encodeURIComponent(entry.game.id)}`}
                                                className="font-semibold text-white hover:text-cyan-400"
                                            >
                                                {entry.game.title}
                                            </Link>
                                            <div className="text-xs text-slate-500">
                                                {formatDate(entry.lastPlayedAt)}
                                                {entry.hasSavedState &&
                                                    " · progress saved"}
                                            </div>
                                        </div>
                                        <Link
                                            href={`/games/${encodeURIComponent(entry.game.id)}`}
                                            className="text-sm font-semibold text-cyan-400 hover:underline"
                                        >
                                            {entry.hasSavedState
                                                ? "Continue"
                                                : "Play"}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>

                <Card
                    className="bg-slate-900/80 border-cyan-500/25 text-slate-100"
                    data-testid="best-scores"
                >
                    <CardHeader>
                        <CardTitle className="text-lg text-cyan-400">
                            My best scores
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {!activity ? (
                            activityPlaceholder
                        ) : activity.bestScores.length === 0 ? (
                            <p className="text-sm text-slate-400">
                                No scores yet.
                            </p>
                        ) : (
                            <ul className="grid gap-2">
                                {activity.bestScores.map((entry) => (
                                    <li
                                        key={entry.game.id}
                                        data-testid="best-score-item"
                                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 px-4 py-3"
                                    >
                                        <div>
                                            <div className="font-semibold text-white">
                                                {entry.game.title}
                                            </div>
                                            <div className="text-xs text-slate-500">
                                                {formatDate(entry.bestScoreAt)}
                                            </div>
                                        </div>
                                        <div className="text-lg font-extrabold text-amber-300 tabular-nums">
                                            {entry.bestScore}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>
            </div>

            <AccountSettings
                user={user}
                onAccountDeleted={() => setSignedOutPath("/")}
            />
        </main>
    );
}
