import { getSession } from "../src/session.js";
import {
    json,
    methodNotAllowed,
    serverError
} from "../src/response.js";

export default async function handler(req, res) {
    if (req.method !== "GET") {
        return methodNotAllowed(res, ["GET"]);
    }

    try {
        const session = await getSession(req);

        if (!session) {
            return json(res, 401, {
                ok: false,
                authenticated: false
            });
        }

        return json(res, 200, {
            ok: true,
            authenticated: true,
            user: {
                id: session.user_id,
                username: session.username
            },
            expiresAt: session.expires_at
        });
    } catch {
        return serverError(res);
    }
}
