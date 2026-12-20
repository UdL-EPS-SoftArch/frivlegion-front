"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/app/components/authentication";
import { UsersService } from "@/api/userApi";
import { clientAuthProvider } from "@/lib/authProvider";
import { User } from "@/types/user";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function UserDetailPage() {
    const params = useParams();
    const userId = params?.id as string;

    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [notFound, setNotFound] = useState(false);
    const { isAdmin } = useAuth();

    const isValidId = /^\d+$/.test(userId ?? "");

    useEffect(() => {
        if (!isValidId) return;
        async function fetchUser() {
            setLoading(true);
            setError(null);
            setNotFound(false);
            try {
                const userService = new UsersService(clientAuthProvider());
                setUser(await userService.getUserById(userId));
            } catch (err) {
                if ((err as { status?: number })?.status === 404) {
                    setNotFound(true);
                } else {
                    console.error(err);
                    setError("Failed to load user data.");
                }
            } finally {
                setLoading(false);
            }
        }
        fetchUser();
    }, [userId, isValidId]);

    if (!isValidId || notFound) {
        return (
            <div
                data-testid="user-not-found"
                className="flex min-h-screen flex-col items-center justify-center gap-3 bg-zinc-50 font-sans dark:bg-black"
            >
                <h1 className="text-2xl font-semibold">User not found</h1>
                <p className="text-sm text-muted-foreground">
                    There is no player with id &quot;{userId}&quot;.
                </p>
                <Link
                    href={isAdmin ? "/users" : "/"}
                    className="text-sm font-semibold text-cyan-500 hover:underline"
                >
                    {isAdmin ? "Back to users" : "Back to the catalog"}
                </Link>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
                <p>Loading...</p>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
                <p role="alert" className="text-red-600">
                    {error ?? "Failed to load user data."}
                </p>
            </div>
        );
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
            <main className="flex min-h-screen w-full max-w-3xl flex-col items-center justify-between py-16 px-16 bg-white dark:bg-black sm:items-start">
                <div className="flex flex-col items-center w-full gap-6 text-center sm:items-start sm:text-left">
                    <div className="space-y-4 w-full">
                        <h1 className="text-2xl font-semibold">{user.username}</h1>
                        <Card className="w-full">
                            <CardHeader>
                                <CardTitle>Player details</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 text-sm">
                                {user.email && (
                                    <p className="text-gray-700">
                                        <strong>Email:</strong> {user.email}
                                    </p>
                                )}
                                <p className="text-gray-700">
                                    <strong>Username:</strong> {user.username}
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </main>
        </div>
    );
}
