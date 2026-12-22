export function getWebAuthnConfig() {
    const production = process.env.NODE_ENV === "production";

    const origin = process.env.WEBAUTHN_ORIGIN
        || (production ? null : "http://localhost:3000");

    if (!origin) {
        throw new Error("WEBAUTHN_ORIGIN is required");
    }

    const url = new URL(origin);

    if (production && url.protocol !== "https:") {
        throw new Error("HTTPS is required in production");
    }

    return {
        rpName: "SUPERNOVA Portfolio",
        rpID: url.hostname,
        origin: url.origin,
        timeout: 60000
    };
}
