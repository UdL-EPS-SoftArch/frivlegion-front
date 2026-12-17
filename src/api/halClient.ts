import halfred, { Resource } from "halfred";
import { clearStoredToken } from "@/lib/authProvider";

const DEV_API_BASE_URL = "http://localhost:8080";

/**
 * Base URL of the FrivLegion API.
 * - Browser: NEXT_PUBLIC_API_BASE_URL, inlined by Next.js at build time.
 * - Server: API_BASE_URL (private, e.g. an internal address), else NEXT_PUBLIC_API_BASE_URL.
 * Only development falls back to localhost; a production build without the variable fails
 * loudly instead of shipping a bundle that points at localhost.
 */
function resolveApiBaseUrl(): string {
    const configured =
        typeof window === "undefined"
            ? process.env.API_BASE_URL || process.env.NEXT_PUBLIC_API_BASE_URL
            : process.env.NEXT_PUBLIC_API_BASE_URL;
    if (configured) {
        return configured.replace(/\/+$/, "");
    }
    if (process.env.NODE_ENV !== "production") {
        return DEV_API_BASE_URL;
    }
    throw new Error(
        "NEXT_PUBLIC_API_BASE_URL is not set. Define it (and optionally API_BASE_URL) " +
            "for production builds; see .env.example."
    );
}

export const API_BASE_URL = resolveApiBaseUrl();

export function mergeHal<T>(obj: Resource): T & Resource {
    return Object.assign(obj, halfred.parse(obj)) as T & Resource;
}

export function mergeHalArray<T>(objs: Resource[]): (T & Resource)[] {
    return objs.map((o) => Object.assign(o, halfred.parse(o)) as T & Resource);
}

async function handleErrorResponse(res: Response, path: string): Promise<never> {
    if (res.status === 401 && !path.includes("/auth/login")) {
        if (typeof window !== "undefined") {
            clearStoredToken();
        }
    }

    let message = `HTTP ${res.status} on ${path}`;
    try {
        const data = await res.json();
        if (data && typeof data.message === "string" && data.message.trim().length > 0) {
            message = data.message;
        } else if (data && Array.isArray(data.errors) && data.errors.length > 0) {
            message = data.errors
                .map((e: { property?: string; message?: string }) =>
                    e.property ? `${e.property}: ${e.message}` : e.message
                )
                .filter(Boolean)
                .join("; ");
        }
    } catch {
        // Ignore JSON parse errors on empty error bodies
    }

    const error = new Error(message) as Error & { status?: number };
    error.status = res.status;
    throw error;
}

export async function getHal(
    path: string,
    authProvider?: { getAuth: () => Promise<string | null> }
) {
    const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
    const authorization = authProvider ? await authProvider.getAuth() : null;
    const res = await fetch(url, {
        headers: {
            Accept: "application/hal+json, application/json",
            ...(authorization ? { Authorization: authorization } : {}),
        },
        cache: "no-store",
    });
    if (!res.ok) {
        await handleErrorResponse(res, path);
    }
    return halfred.parse(await res.json());
}

export async function postHal(
    path: string,
    body: unknown,
    authProvider?: { getAuth: () => Promise<string | null> }
) {
    const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
    const authorization = authProvider ? await authProvider.getAuth() : null;
    const res = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/hal+json, application/json",
            ...(authorization ? { Authorization: authorization } : {}),
        },
        body: JSON.stringify(body),
        cache: "no-store",
    });
    if (!res.ok) {
        await handleErrorResponse(res, path);
    }
    const text = await res.text();
    return halfred.parse(text ? JSON.parse(text) : {});
}

export async function patchHal(
    path: string,
    body: unknown,
    authProvider?: { getAuth: () => Promise<string | null> }
) {
    return (await patchHalWithETag(path, body, authProvider)).resource;
}

/** A HAL resource together with its ETag response header (the entity version), if any. */
export type HalWithETag = { resource: Resource; eTag: string | null };

type AuthSource = { getAuth: () => Promise<string | null> };

async function requestHalWithETag(
    method: "GET" | "POST" | "PATCH",
    path: string,
    body: unknown,
    authProvider?: AuthSource,
    ifMatch?: string | null
): Promise<HalWithETag> {
    const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
    const authorization = authProvider ? await authProvider.getAuth() : null;
    const res = await fetch(url, {
        method,
        headers: {
            ...(method === "GET" ? {} : { "Content-Type": "application/json" }),
            Accept: "application/hal+json, application/json",
            ...(authorization ? { Authorization: authorization } : {}),
            ...(ifMatch ? { "If-Match": ifMatch } : {}),
        },
        ...(method === "GET" ? {} : { body: JSON.stringify(body) }),
        cache: "no-store",
    });
    if (!res.ok) {
        await handleErrorResponse(res, path);
    }
    const text = await res.text();
    return {
        resource: halfred.parse(text ? JSON.parse(text) : {}),
        // Readable cross-origin only if the API exposes it (Access-Control-Expose-Headers).
        eTag: res.headers.get("ETag"),
    };
}

export function getHalWithETag(path: string, authProvider?: AuthSource) {
    return requestHalWithETag("GET", path, undefined, authProvider);
}

export function postHalWithETag(path: string, body: unknown, authProvider?: AuthSource) {
    return requestHalWithETag("POST", path, body, authProvider);
}

/** PATCH; with ifMatch the API answers 409 instead of overwriting a newer version. */
export function patchHalWithETag(
    path: string,
    body: unknown,
    authProvider?: AuthSource,
    ifMatch?: string | null
) {
    return requestHalWithETag("PATCH", path, body, authProvider, ifMatch);
}

export async function postJson<T>(
    path: string,
    body: unknown,
    authProvider?: { getAuth: () => Promise<string | null> }
): Promise<T> {
    const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
    const authorization = authProvider ? await authProvider.getAuth() : null;
    const res = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(authorization ? { Authorization: authorization } : {}),
        },
        body: JSON.stringify(body),
        cache: "no-store",
    });
    if (!res.ok) {
        await handleErrorResponse(res, path);
    }
    return (await res.json()) as T;
}

export async function deleteHal(
    path: string,
    authProvider?: { getAuth: () => Promise<string | null> }
): Promise<void> {
    const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
    const authorization = authProvider ? await authProvider.getAuth() : null;
    const res = await fetch(url, {
        method: "DELETE",
        headers: {
            Accept: "application/hal+json, application/json",
            ...(authorization ? { Authorization: authorization } : {}),
        },
        cache: "no-store",
    });
    if (!res.ok) {
        await handleErrorResponse(res, path);
    }
}
