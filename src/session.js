import { getDB } from "./db.js";
import {
    generateToken,
    hashToken,
    validToken
} from "./security.js";

const COOKIE_NAME = "supernova_session";

export async function createSession(userId) {
    const sql = getDB();
    const token = generateToken();

    await sql`
        INSERT INTO sessions (
            user_id,
            token_hash,
            expires_at
        )
        VALUES (
            ${userId},
            ${hashToken(token)},
            NOW() + INTERVAL '24 hours'
        )
    `;

    return token;
}

export function readSessionToken(req) {
    const cookies = (req.headers.cookie || "").split(";");

    for (const cookie of cookies) {
        const value = cookie.trim();

        if (value.startsWith(COOKIE_NAME + "=")) {
            const token = value.slice(COOKIE_NAME.length + 1);

            return validToken(token) ? token : null;
        }
    }

    return null;
}

export async function getSession(req) {
    const token = readSessionToken(req);

    if (!token) return null;

    const sql = getDB();

    const rows = await sql`
        SELECT
            s.id AS session_id,
            u.id AS user_id,
            u.username,
            s.expires_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ${hashToken(token)}
          AND s.revoked_at IS NULL
          AND s.expires_at > NOW()
    `;

    return rows[0] ?? null;
}

export async function revokeSession(req) {
    const token = readSessionToken(req);

    if (!token) return;

    const sql = getDB();

    await sql`
        UPDATE sessions
        SET revoked_at = NOW()
        WHERE token_hash = ${hashToken(token)}
          AND revoked_at IS NULL
    `;
}

export function setSessionCookie(res, token) {
    const secure = process.env.NODE_ENV === "production"
        ? "; Secure"
        : "";

    res.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=86400${secure}`
    );
}

export function clearSessionCookie(res) {
    const secure = process.env.NODE_ENV === "production"
        ? "; Secure"
        : "";

    res.setHeader(
        "Set-Cookie",
        `${COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`
    );
}
