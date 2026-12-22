import { randomBytes, createHash } from "node:crypto";

export function generateToken() {
    return randomBytes(32).toString("hex");
}

export function hashToken(token) {
    return createHash("sha256")
        .update(token)
        .digest("hex");
}

export function validToken(token) {
    return typeof token === "string"
        && /^[a-f0-9]{64}$/.test(token);
}

export function validUsername(username) {
    return typeof username === "string"
        && /^[a-zA-Z0-9_-]{3,32}$/.test(username);
}
