import test from "node:test";
import assert from "node:assert/strict";

import me from "../api/me.js";
import privateItems from "../api/private-items.js";
import passkeyList from "../api/passkeys/list.js";

function mockResponse() {
    return {
        statusCode: 0,
        headers: {},
        body: null,

        setHeader(name, value) {
            this.headers[name] = value;
        },

        status(code) {
            this.statusCode = code;
            return this;
        },

        json(data) {
            this.body = data;
            return this;
        }
    };
}

const endpoints = [
    ["Session API", me],
    ["Private items API", privateItems],
    ["Passkey list API", passkeyList]
];

for (const [name, handler] of endpoints) {
    test(`${name}: unauthenticated access denied`, async () => {
        const req = {
            method: "GET",
            headers: {}
        };

        const res = mockResponse();

        await handler(req, res);

        assert.equal(res.statusCode, 401);
        assert.equal(res.body.ok, false);
    });

    test(`${name}: invalid method denied`, async () => {
        const req = {
            method: "DELETE",
            headers: {}
        };

        const res = mockResponse();

        await handler(req, res);

        assert.equal(res.statusCode, 405);
    });
}
