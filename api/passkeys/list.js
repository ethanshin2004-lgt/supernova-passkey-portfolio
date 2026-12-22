import { getDB } from "../../src/db.js";
import { getSession } from "../../src/session.js";
import {
    json,
    methodNotAllowed,
    serverError
} from "../../src/response.js";

export default async function handler(req, res) {
    if (req.method !== "GET") {
        return methodNotAllowed(res, ["GET"]);
    }

    try {
        const session = await getSession(req);

        if (!session) {
            return json(res, 401, {
                ok: false,
                error: "AUTHENTICATION_REQUIRED"
            });
        }

        const sql = getDB();

        const passkeys = await sql`
            SELECT
                id,
                name,
                device_type,
                backed_up,
                created_at,
                last_used_at
            FROM passkeys
            WHERE user_id = ${session.user_id}
            ORDER BY created_at DESC
        `;

        return json(res, 200, {
            ok: true,
            passkeys
        });

    } catch {
        return serverError(res);
    }
}
