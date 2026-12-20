// Loads the FrivLegion game catalog into a running API through the admin endpoints.
// The API's `dev` profile (H2, Flyway off) seeds the players but not the games, which
// only come from the Flyway migration (V4__game_url_and_catalog_seed.sql). The E2E
// suite needs them, so CI and local runs call this script: `npm run seed:catalog`.
//
// Env: API_BASE_URL (default http://localhost:8080), ADMIN_USERNAME / ADMIN_PASSWORD
// (default admin / password, the dev-profile seed). PUT is idempotent: re-running is safe.

const apiBaseUrl = (
    process.env.API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    "http://localhost:8080"
).replace(/\/+$/, "");
const username = process.env.ADMIN_USERNAME || "admin";
const password = process.env.ADMIN_PASSWORD || "password";

// Same rows as the API's V4 migration.
const games = [
    {
        id: "snake",
        title: "Snake",
        description: "Guide the snake, eat the apples and do not bite your own tail.",
        category: "Arcade",
    },
    {
        id: "memory-match",
        title: "Memory Match",
        description: "Flip the cards and find every pair in as few moves as possible.",
        category: "Puzzle",
    },
    {
        id: "tic-tac-toe",
        title: "Tic Tac Toe",
        description: "Line up three marks before the computer does.",
        category: "Strategy",
    },
];

async function main() {
    const login = await fetch(`${apiBaseUrl}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
    });
    if (!login.ok) {
        throw new Error(`Admin login failed: HTTP ${login.status}`);
    }
    const { token } = await login.json();

    for (const game of games) {
        const res = await fetch(`${apiBaseUrl}/games/${game.id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
                title: game.title,
                description: game.description,
                category: game.category,
                thumbnailUrl: `/minigames/${game.id}/thumbnail.png`,
                gameUrl: `/minigames/${game.id}/index.html`,
                isActive: true,
            }),
        });
        if (!res.ok) {
            throw new Error(`Seeding ${game.id} failed: HTTP ${res.status}`);
        }
        console.log(`seeded ${game.id} (HTTP ${res.status})`);
    }
}

main().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
