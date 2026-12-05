import { AuthService } from "@/api/authApi";
import type { AuthProvider } from "@/lib/authProvider";

export const ROLE_USER = "ROLE_USER";
export const ROLE_ADMIN = "ROLE_ADMIN";

type IdentityLike = {
    roles?: string[] | null;
    authorities?: { authority: string }[] | null;
};

/**
 * The single rule that turns a `GET /identity` response into roles, shared by the browser
 * (AuthProvider) and the server (Server Components) so both decide the same way.
 * `/players/{id}` carries no roles at all; only `/identity` does.
 */
export function rolesFromIdentity(identity: IdentityLike | null | undefined): string[] {
    if (!identity) return [];
    if (Array.isArray(identity.roles) && identity.roles.length > 0) {
        return identity.roles;
    }
    if (Array.isArray(identity.authorities) && identity.authorities.length > 0) {
        return identity.authorities.map((a) => a.authority);
    }
    // An authenticated identity without explicit roles is a regular player.
    return [ROLE_USER];
}

export function hasRole(roles: readonly string[], role: string): boolean {
    return roles.includes(role);
}

/**
 * Roles of the current session, read from `GET /identity` with the given auth provider
 * (`serverAuthProvider` in Server Components, `clientAuthProvider()` in the browser).
 * - No token, or a token the API rejects (401): `[]`, i.e. anonymous.
 * - Any other failure (API down, 5xx...): `[ROLE_USER]`, so the page keeps working with the
 *   least privileges instead of crashing.
 */
export async function getCurrentRoles(authProvider: AuthProvider): Promise<string[]> {
    if (!(await authProvider.getAuth())) {
        return [];
    }
    try {
        const identity = await new AuthService(authProvider).getIdentity();
        return identity ? rolesFromIdentity(identity) : [];
    } catch (err) {
        if ((err as { status?: number })?.status === 401) {
            return [];
        }
        return [ROLE_USER];
    }
}
