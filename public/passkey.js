(() => {
    const $ = id => document.getElementById(id);

    const locked = $("vault-locked");
    const content = $("vault-content");
    const status = $("vault-status");
    const username = $("passkey-username");

    const registerButton = $("passkey-register");
    const loginButton = $("passkey-login");
    const addButton = $("passkey-add");
    const logoutButton = $("passkey-logout");

    const buttons = [
        registerButton,
        loginButton,
        addButton,
        logoutButton
    ];

    let currentUser = null;
    let busy = false;

    function message(text) {
        status.textContent = text;
    }

    function setBusy(value) {
        busy = value;

        for (const button of buttons) {
            button.disabled = value;
        }
    }

    async function api(path, body) {
        const response = await fetch(path, {
            method: body === undefined ? "GET" : "POST",
            credentials: "same-origin",
            cache: "no-store",
            headers: body === undefined
                ? {}
                : { "Content-Type": "application/json" },
            body: body === undefined
                ? undefined
                : JSON.stringify(body)
        });

        const data = await response.json();

        if (!response.ok) {
            const error = new Error(
                data.error || `HTTP_${response.status}`
            );

            error.status = response.status;
            throw error;
        }

        return data;
    }

    function showLocked() {
        currentUser = null;
        locked.hidden = false;
        content.hidden = true;

        $("private-items").replaceChildren();
        $("passkey-list").replaceChildren();
    }

    function renderList(container, items, formatter) {
        container.replaceChildren();

        if (!items.length) {
            const p = document.createElement("p");
            p.textContent = "저장된 자료가 없습니다.";
            container.append(p);
            return;
        }

        for (const item of items) {
            const p = document.createElement("p");
            p.textContent = formatter(item);
            container.append(p);
        }
    }

    async function refresh() {
        try {
            const me = await api("/api/me");

            const [items, keys] = await Promise.all([
                api("/api/private-items"),
                api("/api/passkeys/list")
            ]);

            currentUser = me.user;

            renderList(
                $("private-items"),
                items.items,
                item => `${item.title}: ${item.content}`
            );

            renderList(
                $("passkey-list"),
                keys.passkeys,
                key => `${key.name} | ${key.device_type || "unknown"}`
            );

            locked.hidden = true;
            content.hidden = false;

            message(`인증 완료: ${currentUser.username}`);

        } catch (error) {
            showLocked();

            if (error.status === 401) {
                message("패스키로 로그인해 주세요.");
                return;
            }

            throw error;
        }
    }

    function getUsername() {
        const value = username.value.trim();

        if (!/^[a-zA-Z0-9_-]{3,32}$/.test(value)) {
            throw new Error("영문, 숫자, _, -를 사용해 3~32자로 입력해 주세요.");
        }

        return value;
    }

    async function register(name) {
        const pending = await api(
            "/api/passkeys/register-options",
            { username: name }
        );

        const response =
            await SimpleWebAuthnBrowser.startRegistration({
                optionsJSON: pending.options
            });

        await api("/api/passkeys/register-verify", {
            challengeId: pending.challengeId,
            response
        });

        await refresh();
    }

    async function login() {
        const pending = await api(
            "/api/passkeys/login-options",
            { username: getUsername() }
        );

        const response =
            await SimpleWebAuthnBrowser.startAuthentication({
                optionsJSON: pending.options
            });

        await api("/api/passkeys/login-verify", {
            challengeId: pending.challengeId,
            response
        });

        await refresh();
    }

    async function run(action) {
        if (busy) return;

        setBusy(true);

        try {
            message("처리 중...");
            await action();

        } catch (error) {
            message(`Error: ${error.message}`);

        } finally {
            setBusy(false);
        }
    }

    registerButton.addEventListener("click", () => {
        run(() => register(getUsername()));
    });

    loginButton.addEventListener("click", () => {
        run(login);
    });

    addButton.addEventListener("click", () => {
        run(async () => {
            if (!currentUser) {
                throw new Error("인증이 필요합니다.");
            }

            await register(currentUser.username);
        });
    });

    logoutButton.addEventListener("click", () => {
        run(async () => {
            await api("/api/logout", {});
            showLocked();
            message("로그아웃되었습니다.");
        });
    });

    if (
        !window.isSecureContext ||
        !window.PublicKeyCredential ||
        !window.SimpleWebAuthnBrowser
    ) {
        message("이 브라우저는 패스키를 지원하지 않습니다.");
        setBusy(true);
        return;
    }

    run(refresh);
})();
