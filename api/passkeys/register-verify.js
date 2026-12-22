import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { getDB } from "../../src/db.js";
import { getWebAuthnConfig } from "../../src/webauthn.js";
import { validUsername } from "../../src/security.js";
import {
    getSession,
    createSession,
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
            !response ||
            typeof response !== "object"
        ) {
            return json(res, 400, {
                ok: false,
                error: "INVALID_REQUEST"
            });
        }

        const sql = getDB();
        const session = await getSession(req);

        const rows = await sql`
            UPDATE challenges
            SET consumed_at = NOW()
            WHERE id = ${challengeId}
              AND purpose = 'registration'
              AND consumed_at IS NULL
              AND expires_at > NOW()
              AND registration_session_id
                  IS NOT DISTINCT FROM
                  ${session?.session_id ?? null}::uuid
              AND user_id
                  IS NOT DISTINCT FROM
                  ${session?.user_id ?? null}::uuid
            RETURNING *
        `;

        const pending = rows[0];

        if (!pending) {
            return json(res, 400, {
                ok: false,
                error: "INVALID_CHALLENGE"
            });
        }

        let verification;

        try {
            verification = await verifyRegistrationResponse({
                response,
                expectedChallenge: pending.challenge,
                expectedOrigin: config.origin,
                expectedRPID: config.rpID,
                requireUserVerification: true
            });
        } catch {
            return json(res, 400, {
                ok: false,
                error: "VERIFICATION_FAILED"
            });
        }

        if (!verification.verified) {
            return json(res, 400, {
                ok: false,
                error: "VERIFICATION_FAILED"
            });
        }

        const info = verification.registrationInfo;
        const credential = info.credential;
        const userId = pending.registration_user_id;
        const username = pending.registration_username;

        if (!userId || !validUsername(username)) {
            return serverError(res);
        }

        const queries = [];

        if (!pending.user_id) {
            queries.push(sql`
                INSERT INTO users (id, username)
                VALUES (${userId}, ${username})
            `);
        } else if (session?.user_id !== userId) {
            return json(res, 403, {
                ok: false,
                error: "REGISTRATION_NOT_ALLOWED"
            });
        }

        queries.push(sql`
            INSERT INTO passkeys (
                id,
                user_id,
                public_key,
                counter,
                transports,
                device_type,
                backed_up
            )
            VALUES (
                ${credential.id},
                ${userId},
                ${Buffer.from(credential.publicKey)},
                ${credential.counter},
                ${JSON.stringify(credential.transports ?? [])}::jsonb,
                ${info.credentialDeviceType},
                ${info.credentialBackedUp}
            )
        `);

        try {
            await sql.transaction(queries);
        } catch (error) {
            if (error.code === "23505") {
                return json(res, 409, {
                    ok: false,
                    error: "REGISTRATION_CONFLICT"
                });
            }

            throw error;
        }

        if (!session) {
            const token = await createSession(userId);
            setSessionCookie(res, token);
        }

        return json(res, 201, {
            ok: true,
            verified: true,
            username
        });

    } catch {
        return serverError(res);
    }
}
