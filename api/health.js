import { getDB } from "../src/db.js";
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
        const sql = getDB();

        await sql`SELECT 1`;

        return json(res, 200, {
            ok: true,
            service: "supernova-passkey-portfolio",
            database: "connected"
        });
    } catch (error) {
        console.error("[HEALTH_CHECK_FAILED]", {
            name: error?.name || "UnknownError",
            code: error?.code || null,
            databaseConfigured: Boolean(process.env.DATABASE_URL),
            databaseUrlFormatValid: /^postgres(?:ql)?:\/\//.test(
                process.env.DATABASE_URL || ""
            ),
            originConfigured: Boolean(process.env.WEBAUTHN_ORIGIN)
        });
        return serverError(res);
    }
}
