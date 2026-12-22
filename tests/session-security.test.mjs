import test from "node:test";
import assert from "node:assert/strict";

import {
    generateToken,
    hashToken,
    validToken
} from "../src/security.js";

import {
    readSessionToken,
    setSessionCookie,
    clearSessionCookie
} from "../src/session.js";

test("Session tokens are random", () => {
    const a = generateToken();
    const b = generateToken();

    assert.equal(a.length, 64);
    assert.equal(validToken(a), true);
    assert.notEqual(a, b);
});

test("Session tokens are hashed", () => {
    const token = generateToken();

    assert.equal(hashToken(token).length, 64);
    assert.notEqual(hashToken(token), token);
    assert.equal(hashToken(token), hashToken(token));
});

test("Malformed session token is rejected", () => {
    assert.equal(readSessionToken({
        headers: {
            cookie: "supernova_session=invalid"
        }
    }), null);
});

test("Session cookie has security attributes", () => {
    let cookie;

    const res = {
        setHeader(name, value) {
            cookie = value;
        }
    };

    setSessionCookie(res, generateToken());

    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /SameSite=Strict/);
    assert.match(cookie, /Path=\//);
    assert.match(cookie, /Max-Age=86400/);
});

test("Logout cookie expires immediately", () => {
    let cookie;

    clearSessionCookie({
        setHeader(name, value) {
            cookie = value;
        }
    });

    assert.match(cookie, /Max-Age=0/);
});
