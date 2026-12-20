"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { GameService } from "@/api/gameApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { Game } from "@/types/game";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const DEFAULT_CATEGORIES = ["Arcade", "Puzzle", "Strategy"];

export default function HomePage() {
    const [games, setGames] = useState<Game[]>([]);
    const [knownCategories, setKnownCategories] =
        useState<string[]>(DEFAULT_CATEGORIES);
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let mounted = true;
        const trimmedQuery = searchQuery.trim();
        const activeCategory =
            selectedCategory && selectedCategory !== "ALL"
                ? selectedCategory.trim()
                : "";

        (async () => {
            setLoading(true);
            setError(null);
            try {
                const service = new GameService(clientAuthProvider());
                let result: Game[];

                if (trimmedQuery && activeCategory) {
                    const matchedByTitle =
                        await service.searchByTitle(trimmedQuery);
                    result = matchedByTitle.filter(
                        (game) =>
                            game.category?.toLowerCase() ===
                            activeCategory.toLowerCase()
                    );
                } else if (trimmedQuery) {
                    result = await service.searchByTitle(trimmedQuery);
                } else if (activeCategory) {
                    result = await service.findByCategory(activeCategory);
                } else {
                    result = await service.getActiveGames();
                }

                if (mounted) {
                    setGames(result);
                    if (!trimmedQuery && !activeCategory) {
                        const discovered = Array.from(
                            new Set([
                                ...DEFAULT_CATEGORIES,
                                ...result
                                    .map((g) => g.category?.trim())
                                    .filter((c): c is string => Boolean(c)),
                            ])
                        ).sort((a, b) => a.localeCompare(b));
                        setKnownCategories(discovered);
                    }
                }
            } catch (err) {
                if (mounted) {
                    setError(
                        err instanceof Error
                            ? err.message
                            : "Failed to load game catalog"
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
    }, [searchQuery, selectedCategory]);

    const hasActiveFilters = useMemo(
        () =>
            searchQuery.trim().length > 0 ||
            (selectedCategory !== "" && selectedCategory !== "ALL"),
        [searchQuery, selectedCategory]
    );

    const handleResetFilters = () => {
        setSearchQuery("");
        setSelectedCategory("ALL");
    };

    return (
        <main className="max-w-7xl mx-auto px-6 py-10">
            <div className="mb-8 flex flex-col gap-6">
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-white">
                        Minigame Catalog
                    </h1>
                    <p className="text-slate-400 mt-1">
                        Pick an arcade challenge, climb the leaderboards, and
                        save your progress.
                    </p>
                </div>

                <div className="rounded-xl border border-cyan-500/25 bg-slate-900/80 p-4 flex flex-col md:flex-row gap-4 items-stretch md:items-end">
                    <div className="flex-1 flex flex-col gap-1.5">
                        <Label
                            htmlFor="catalog-search"
                            className="text-xs font-bold uppercase tracking-wider text-slate-300"
                        >
                            Search by title
                        </Label>
                        <Input
                            id="catalog-search"
                            type="search"
                            aria-label="Search games by title"
                            placeholder="Search minigames by title..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-slate-950/80 border-slate-700 text-white placeholder:text-slate-500 focus-visible:border-cyan-400"
                        />
                    </div>

                    <div className="w-full md:w-56 flex flex-col gap-1.5">
                        <Label
                            htmlFor="catalog-category"
                            className="text-xs font-bold uppercase tracking-wider text-slate-300"
                        >
                            Category
                        </Label>
                        <select
                            id="catalog-category"
                            aria-label="Filter by category"
                            value={selectedCategory}
                            onChange={(e) =>
                                setSelectedCategory(e.target.value)
                            }
                            className="h-9 w-full rounded-md border border-slate-700 bg-slate-950/80 px-3 py-1 text-sm text-white outline-none focus:border-cyan-400"
                        >
                            <option value="ALL">All Categories</option>
                            {knownCategories.map((category) => (
                                <option key={category} value={category}>
                                    {category}
                                </option>
                            ))}
                        </select>
                    </div>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={handleResetFilters}
                            className="h-9 px-4 rounded-md border border-slate-700 bg-slate-950 text-xs font-bold uppercase tracking-wider text-cyan-300 hover:border-cyan-400 hover:text-cyan-200 transition cursor-pointer"
                        >
                            Clear filters
                        </button>
                    )}
                </div>
            </div>

            {loading && (
                <div
                    role="status"
                    className="rounded-xl border border-slate-800 bg-slate-900/60 p-10 text-center text-slate-400"
                >
                    Loading minigames...
                </div>
            )}

            {!loading && error && (
                <div
                    role="alert"
                    className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-6 text-rose-200"
                >
                    Unable to load game catalog: {error}
                </div>
            )}

            {!loading && !error && games.length === 0 && (
                <div
                    data-testid="empty-catalog-state"
                    className="rounded-xl border border-slate-800 bg-slate-900/60 p-10 text-center space-y-3"
                >
                    <h2 className="text-lg font-bold text-white">
                        No games found
                    </h2>
                    <p className="text-sm text-slate-400">
                        {hasActiveFilters
                            ? "No active minigames match your current search or category filter."
                            : "No active minigames found in the catalog."}
                    </p>
                    {hasActiveFilters && (
                        <div className="pt-2">
                            <button
                                type="button"
                                onClick={handleResetFilters}
                                className="inline-flex items-center justify-center rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold uppercase tracking-wider text-slate-950 hover:bg-cyan-400 transition cursor-pointer"
                            >
                                Reset filters
                            </button>
                        </div>
                    )}
                </div>
            )}

            {!loading && !error && games.length > 0 && (
                <div
                    data-testid="catalog-grid"
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
                >
                    {games.map((game) => (
                        <Card
                            key={game.id}
                            className="overflow-hidden bg-slate-900/80 border-cyan-500/25 hover:border-cyan-400 transition flex flex-col"
                        >
                            <div className="relative aspect-[4/3] w-full bg-slate-950 overflow-hidden">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                    src={
                                        game.thumbnailUrl ||
                                        `/minigames/${game.id}/thumbnail.png`
                                    }
                                    alt={game.title}
                                    className="w-full h-full object-cover"
                                />
                                {game.category && (
                                    <span className="absolute top-3 right-3 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-950/85 border border-cyan-400/40 text-cyan-300">
                                        {game.category}
                                    </span>
                                )}
                            </div>
                            <CardHeader className="pb-2">
                                <CardTitle className="text-xl text-white">
                                    {game.title}
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="flex flex-col flex-1 gap-4">
                                {game.description && (
                                    <p className="text-sm text-slate-400 flex-1">
                                        {game.description}
                                    </p>
                                )}
                                <Link
                                    href={`/games/${encodeURIComponent(game.id)}`}
                                    className="inline-flex items-center justify-center rounded-lg bg-cyan-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-cyan-400 transition"
                                >
                                    Play Now
                                </Link>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}
        </main>
    );
}
