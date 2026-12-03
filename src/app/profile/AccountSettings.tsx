"use client";

import React, { useState } from "react";
import { SubmitHandler, useForm } from "react-hook-form";
import { UsersService } from "@/api/userApi";
import { useAuth } from "@/app/components/authentication";
import { clientAuthProvider } from "@/lib/authProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { User } from "@/types/user";

type FormValues = {
    email: string;
    newPassword: string;
    confirmPassword: string;
};

export default function AccountSettings({
    user,
    onAccountDeleted,
}: {
    user: User;
    /** Called right before logging out, so the page can choose where to go next. */
    onAccountDeleted: () => void;
}) {
    const { refreshIdentity, logout } = useAuth();
    const [message, setMessage] = useState<string | null>(null);
    const [formError, setFormError] = useState<string | null>(null);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<FormValues>({
        defaultValues: {
            email: user.email ?? "",
            newPassword: "",
            confirmPassword: "",
        },
    });

    const playerId = user.id;

    const onSubmit: SubmitHandler<FormValues> = async (data) => {
        setMessage(null);
        setFormError(null);
        if (playerId === undefined) {
            setFormError("Your player id is unknown; please log in again.");
            return;
        }
        const emailChanged = data.email.trim() !== (user.email ?? "");
        if (!emailChanged && !data.newPassword) {
            setFormError("Nothing to update.");
            return;
        }
        try {
            const service = new UsersService(clientAuthProvider());
            await service.updatePlayer(playerId, {
                email: emailChanged ? data.email : undefined,
                password: data.newPassword || undefined,
            });
            const refreshed = await refreshIdentity();
            reset({
                email: refreshed?.email ?? data.email.trim(),
                newPassword: "",
                confirmPassword: "",
            });
            setMessage("Account updated");
        } catch (err) {
            setFormError(
                err instanceof Error ? err.message : "Could not update account"
            );
        }
    };

    const handleDelete = async () => {
        if (playerId === undefined) return;
        setDeleting(true);
        setDeleteError(null);
        try {
            const service = new UsersService(clientAuthProvider());
            await service.deletePlayer(playerId);
            onAccountDeleted();
            logout();
        } catch (err) {
            setDeleteError(
                err instanceof Error ? err.message : "Could not delete account"
            );
            setDeleting(false);
        }
    };

    return (
        <Card
            className="bg-slate-900/80 border-cyan-500/25 text-slate-100"
            data-testid="account-settings"
        >
            <CardHeader>
                <CardTitle className="text-lg text-cyan-400">
                    Account Settings
                </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-8">
                <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4">
                    {message && (
                        <p
                            role="status"
                            className="text-sm text-emerald-300 bg-emerald-500/15 border border-emerald-500/40 rounded-md px-3 py-2"
                        >
                            {message}
                        </p>
                    )}
                    {formError && (
                        <p
                            role="alert"
                            className="text-sm text-rose-300 bg-rose-500/15 border border-rose-500/40 rounded-md px-3 py-2"
                        >
                            {formError}
                        </p>
                    )}

                    <div className="grid gap-1.5">
                        <Label htmlFor="email">Email</Label>
                        <Input
                            id="email"
                            type="email"
                            {...register("email", {
                                required: "Email is required",
                                pattern: {
                                    value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                                    message: "Enter a valid email",
                                },
                            })}
                        />
                        {errors.email && (
                            <p className="text-sm text-rose-400 mt-1">
                                {errors.email.message}
                            </p>
                        )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="grid gap-1.5">
                            <Label htmlFor="newPassword">New password</Label>
                            <Input
                                id="newPassword"
                                type="password"
                                autoComplete="new-password"
                                placeholder="Leave blank to keep it"
                                {...register("newPassword", {
                                    validate: (value) =>
                                        !value ||
                                        value.length >= 8 ||
                                        "Password must have at least 8 characters",
                                })}
                            />
                            {errors.newPassword && (
                                <p className="text-sm text-rose-400 mt-1">
                                    {errors.newPassword.message}
                                </p>
                            )}
                        </div>
                        <div className="grid gap-1.5">
                            <Label htmlFor="confirmPassword">
                                Confirm new password
                            </Label>
                            <Input
                                id="confirmPassword"
                                type="password"
                                autoComplete="new-password"
                                {...register("confirmPassword", {
                                    validate: (value, values) =>
                                        value === values.newPassword ||
                                        "Passwords do not match",
                                })}
                            />
                            {errors.confirmPassword && (
                                <p className="text-sm text-rose-400 mt-1">
                                    {errors.confirmPassword.message}
                                </p>
                            )}
                        </div>
                    </div>

                    <div>
                        <Button
                            type="submit"
                            disabled={isSubmitting}
                            className="bg-cyan-500 text-slate-950 font-bold hover:bg-cyan-400"
                        >
                            {isSubmitting ? "Saving..." : "Save changes"}
                        </Button>
                    </div>
                </form>

                <div className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-4 grid gap-3">
                    <div>
                        <div className="font-semibold text-rose-300">
                            Delete account
                        </div>
                        <p className="text-sm text-slate-400">
                            This permanently removes your account, scores and
                            saved progress.
                        </p>
                    </div>
                    {deleteError && (
                        <p role="alert" className="text-sm text-rose-300">
                            {deleteError}
                        </p>
                    )}
                    {confirmingDelete ? (
                        <div className="flex gap-3">
                            <Button
                                type="button"
                                variant="destructive"
                                disabled={deleting}
                                onClick={handleDelete}
                            >
                                {deleting ? "Deleting..." : "Yes, delete my account"}
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                disabled={deleting}
                                onClick={() => setConfirmingDelete(false)}
                            >
                                Cancel
                            </Button>
                        </div>
                    ) : (
                        <div>
                            <Button
                                type="button"
                                variant="destructive"
                                onClick={() => setConfirmingDelete(true)}
                            >
                                Delete account
                            </Button>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
