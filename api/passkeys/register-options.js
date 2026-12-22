import { randomUUID } from "node:crypto";
import { generateRegistrationOptions } from "@simplewebauthn/server";
import { getDB } from "../../src/db.js";
import { getSession } from "../../src/session.js";
import { validUsername } from "../../src/security.js";
import { getWebAuthnConfig } from "../../src/webauthn.js";
import {
    json,
    methodNotAllowed,
    serverError
} from "../../src/response.js";

export default async function handler(req, res) {
    if (req.method !== "POST") {
        return methodNotAllowed(res, ["POST"]);
    }

    try {
        const username = req.body?.username;

        if (!validUsername(username)) {
            return json(res, 400, {
                ok: false,
                error: "INVALID_USERNAME"
            });
        }

        const config = getWebAuthnConfig();

        if (req.headers.origin !== config.origin) {
            return json(res, 403, {
                ok: false,
                error: "INVALID_ORIGIN"
            });
        }

        const sql = getDB();
        const session = await getSession(req);

        const users = await sql`
            SELECT id, username
            FROM users
            WHERE username = ${username}
        `;

        const user = users[0];

        if (user && session?.user_id !== user.id) {
            return json(res, 403, {
                ok: false,
                error: "REGISTRATION_NOT_ALLOWED"
            });
        }

        if (session && session.username !== username) {
            return json(res, 403, {
                ok: false,
                error: "REGISTRATION_NOT_ALLOWED"
            });
        }

        const userId = user?.id ?? randomUUID();

        const credentials = user
            ? await sql`
                SELECT id, transports
                FROM passkeys
                WHERE user_id = ${user.id}
              `
            : [];

        const options = await generateRegistrationOptions({
            rpName: config.rpName,
            rpID: config.rpID,
            userName: username,
            userID: new TextEncoder().encode(userId),
            userDisplayName: username,
            timeout: config.timeout,
            attestationType: "none",
            excludeCredentials: credentials.map(c => ({
                id: c.id,
                transports: c.transports
            })),
            authenticatorSelection: {
                residentKey: "required",
                userVerification: "required"
            }
        });

        const rows = await sql`
            INSERT INTO challenges (
                user_id,
                challenge,
                purpose,
                registration_username,
                registration_session_id,
                registration_user_id,
                expires_at
            )
            VALUES (
                ${user?.id ?? null},
                ${options.challenge},
                'registration',
                ${username},
                ${session?.session_id ?? null},
                ${userId},
                NOW() + INTERVAL '5 minutes'
            )
            RETURNING id
        `;

        return json(res, 200, {
            ok: true,
            challengeId: rows[0].id,
            options
        });
    } catch {
        return serverError(res);
    }
}
