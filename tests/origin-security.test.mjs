import test from "node:test";
import assert from "node:assert/strict";

import logout from "../api/logout.js";
import registerOptions from "../api/passkeys/register-options.js";
import loginOptions from "../api/passkeys/login-options.js";
import registerVerify from "../api/passkeys/register-verify.js";
import loginVerify from "../api/passkeys/login-verify.js";

process.env.WEBAUTHN_ORIGIN = "http://localhost:3000";

const endpoints = [
    ["Logout", logout],
    ["Register options", registerOptions],
    ["Login options", loginOptions],
    ["Register verify", registerVerify],
    ["Login verify", loginVerify]
];

for (const [name, handler] of endpoints) {
    test(`${name}: foreign origin rejected`, async () => {
        const req = {
            method: "POST",
            headers: {
                origin: "https://example.invalid"
            },
            body: {
                username: "supernova"
            }
        };

        const res = {
            statusCode: 0,
            body: null,
            setHeader() {},
            status(code) {
                this.statusCode = code;
                return this;
            },
            json(data) {
                this.body = data;
                return this;
            }
        };

        await handler(req, res);

        assert.equal(res.statusCode, 403);
        assert.equal(res.body.error, "INVALID_ORIGIN");
    });
}
