import {
    revokeSession,
    clearSessionCookie
} from "../src/session.js";

import { getWebAuthnConfig } from "../src/webauthn.js";

import {
    json,
    methodNotAllowed,
    serverError
} from "../src/response.js";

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

        await revokeSession(req);

        clearSessionCookie(res);

        return json(res, 200, {
            ok: true
        });
    } catch {
        return serverError(res);
    }
}
