import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { getDB } from "../../src/db.js";
import { validUsername } from "../../src/security.js";
import { getWebAuthnConfig } from "../../src/webauthn.js";
import { saveChallenge } from "../../src/challenge.js";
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
        const config = getWebAuthnConfig();

        if (req.headers.origin !== config.origin) {
            return json(res, 403, {
                ok: false,
                error: "INVALID_ORIGIN"
            });
        }

        const username = req.body?.username;

        if (!validUsername(username)) {
            return json(res, 400, {
                ok: false,
                error: "INVALID_USERNAME"
            });
        }

        const sql = getDB();

        const users = await sql`
            SELECT id
            FROM users
            WHERE username = ${username}
        `;

        const user = users[0];

        if (!user) {
            return json(res, 401, {
                ok: false,
                error: "AUTHENTICATION_FAILED"
            });
        }

        const credentials = await sql`
            SELECT id, transports
            FROM passkeys
            WHERE user_id = ${user.id}
        `;

        if (!credentials.length) {
            return json(res, 401, {
                ok: false,
                error: "AUTHENTICATION_FAILED"
            });
        }

        const options = await generateAuthenticationOptions({
            rpID: config.rpID,
            timeout: config.timeout,
            userVerification: "required",
            allowCredentials: credentials.map(c => ({
                id: c.id,
                transports: c.transports
            }))
        });

        const pending = await saveChallenge({
            userId: user.id,
            challenge: options.challenge,
            purpose: "authentication"
        });

        return json(res, 200, {
            ok: true,
            challengeId: pending.id,
            options
        });

    } catch {
        return serverError(res);
    }
}
