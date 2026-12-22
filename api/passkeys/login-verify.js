import { verifyAuthenticationResponse } from "@simplewebauthn/server";
import { getDB } from "../../src/db.js";
import { getWebAuthnConfig } from "../../src/webauthn.js";
import {
    createSession,
    revokeSession,
    setSessionCookie
} from "../../src/session.js";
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

        const { challengeId, response } = req.body ?? {};

        if (
            typeof challengeId !== "string" ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(challengeId) ||
            typeof response?.id !== "string"
        ) {
            return json(res, 400, {
                ok: false,
                error: "INVALID_REQUEST"
            });
        }

        const sql = getDB();

        const challenges = await sql`
            UPDATE challenges
            SET consumed_at = NOW()
            WHERE id = ${challengeId}
              AND purpose = 'authentication'
              AND consumed_at IS NULL
              AND expires_at > NOW()
            RETURNING user_id, challenge
        `;

        const pending = challenges[0];

        if (!pending) {
            return json(res, 400, {
                ok: false,
                error: "INVALID_CHALLENGE"
            });
        }

        const credentials = await sql`
            SELECT
                p.id,
                p.user_id,
                encode(p.public_key, 'base64') AS public_key,
                p.counter,
                p.transports,
                u.username
            FROM passkeys p
            JOIN users u ON u.id = p.user_id
            WHERE p.id = ${response.id}
              AND p.user_id = ${pending.user_id}
        `;

        const stored = credentials[0];

        if (!stored) {
            return json(res, 401, {
                ok: false,
                error: "AUTHENTICATION_FAILED"
            });
        }

        let verification;

        try {
            verification = await verifyAuthenticationResponse({
                response,
                expectedChallenge: pending.challenge,
                expectedOrigin: config.origin,
                expectedRPID: config.rpID,
                requireUserVerification: true,
                credential: {
                    id: stored.id,
                    publicKey: new Uint8Array(
                        Buffer.from(stored.public_key, "base64")
                    ),
                    counter: Number(stored.counter),
                    transports: stored.transports
                }
            });
        } catch {
            return json(res, 401, {
                ok: false,
                error: "AUTHENTICATION_FAILED"
            });
        }

        if (!verification.verified) {
            return json(res, 401, {
                ok: false,
                error: "AUTHENTICATION_FAILED"
            });
        }

        const info = verification.authenticationInfo;

        const updated = await sql`
            UPDATE passkeys
            SET counter = ${info.newCounter},
                last_used_at = NOW(),
                device_type = ${info.credentialDeviceType},
                backed_up = ${info.credentialBackedUp}
            WHERE id = ${stored.id}
              AND user_id = ${stored.user_id}
              AND counter = ${stored.counter}
            RETURNING id
        `;

        if (!updated.length) {
            return json(res, 409, {
                ok: false,
                error: "AUTHENTICATION_CONFLICT"
            });
        }

        await revokeSession(req);

        const token = await createSession(stored.user_id);

        setSessionCookie(res, token);

        return json(res, 200, {
            ok: true,
            authenticated: true,
            username: stored.username
        });

    } catch {
        return serverError(res);
    }
}
