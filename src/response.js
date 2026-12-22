export function json(res, status, data) {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    return res.status(status).json(data);
}

export function methodNotAllowed(res, methods) {
    res.setHeader("Allow", methods.join(", "));

    return json(res, 405, {
        ok: false,
        error: "METHOD_NOT_ALLOWED"
    });
}

export function serverError(res) {
    return json(res, 500, {
        ok: false,
        error: "INTERNAL_SERVER_ERROR"
    });
}
