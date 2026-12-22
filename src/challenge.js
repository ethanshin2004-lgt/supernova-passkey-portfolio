import { getDB } from "./db.js";

export async function saveChallenge({
    userId,
    challenge,
    purpose
}) {
    const sql = getDB();

    const rows = await sql`
        INSERT INTO challenges (
            user_id,
            challenge,
            purpose,
            expires_at
        )
        VALUES (
            ${userId},
            ${challenge},
            ${purpose},
            NOW() + INTERVAL '5 minutes'
        )
        RETURNING id, expires_at
    `;

    return rows[0];
}

export async function consumeChallenge({
    id,
    userId,
    purpose
}) {
    const sql = getDB();

    const rows = await sql`
        UPDATE challenges
        SET consumed_at = NOW()
        WHERE id = ${id}
          AND user_id = ${userId}
          AND purpose = ${purpose}
          AND consumed_at IS NULL
          AND expires_at > NOW()
        RETURNING challenge
    `;

    return rows[0]?.challenge ?? null;
}
