import Link from "next/link";
import { redirect } from "next/navigation";
import {UsersService} from "@/api/userApi";
import {serverAuthProvider} from "@/lib/authProvider";
import { getCurrentRoles, hasRole, ROLE_ADMIN } from "@/lib/roles";

export default async function UsersPage() {
    // Check the role before asking for the list: GET /players is admin-only, and calling it
    // as a player (403) or anonymously (401) used to crash the page with a 500.
    const roles = await getCurrentRoles(serverAuthProvider);
    if (roles.length === 0) {
        redirect("/login");
    }
    if (!hasRole(roles, ROLE_ADMIN)) {
        return (
            <div
                data-testid="users-forbidden"
                className="flex min-h-screen flex-col items-center justify-center gap-3 bg-zinc-50 font-sans dark:bg-black"
            >
                <h1 className="text-2xl font-semibold">Admins only</h1>
                <p className="text-sm text-muted-foreground">
                    The list of players is only available to administrators.
                </p>
                <Link href="/" className="text-sm font-semibold text-cyan-500 hover:underline">
                    Back to the catalog
                </Link>
            </div>
        );
    }

    const service = new UsersService(serverAuthProvider)
    const users = await service.getUsers();
    return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 font-sans dark:bg-black">
            <main className="flex min-h-screen w-full max-w-3xl flex-col items-center justify-between py-16 px-16 bg-white dark:bg-black sm:items-start">
                <div className="flex flex-col items-center w-full gap-6 text-center sm:items-start sm:text-left">
            <h1 className="text-2xl font-semibold mb-6">Users</h1>

            <ul className="space-y-3 w-full">
                {users.map((user) => (
                    <li
                        key={user.username}
                        className="p-4 w-full border rounded-lg bg-white shadow-sm hover:shadow transition dark:bg-black"
                    >
                        <Link className="font-medium" href={`/users/${user.id}`}>
                            {user.username}
                        </Link>

                        {user.email && (
                            <div className="text-gray-600 text-sm">{user.email}</div>
                        )}
                    </li>
                ))}
            </ul>
                </div>
            </main>
        </div>
    );
}
