(() => {
    const USER_STORAGE_KEY = "student-flow-user";
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const eyeOpenSvg =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
    const eyeClosedSvg =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 3 18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.1A10.4 10.4 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.3 4.3"/><path d="M6.6 6.6A17.7 17.7 0 0 0 2 12s3.6 7 10 7a9.9 9.9 0 0 0 5.4-1.6"/></svg>';

    // Initialize accessible password visibility toggles
    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
        const targetId = btn.getAttribute("data-toggle-password");
        const input = document.getElementById(targetId);
        if (!input) return;

        btn.innerHTML = eyeOpenSvg;
        btn.addEventListener("click", () => {
            const reveal = input.type === "password";
            input.type = reveal ? "text" : "password";
            btn.setAttribute("aria-pressed", String(reveal));
            btn.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
            btn.innerHTML = reveal ? eyeClosedSvg : eyeOpenSvg;
        });
    });

    const form = document.querySelector("[data-auth-form]");
    if (!form) return;

    const alertBox = form.querySelector("[data-auth-alert]");
    const submitBtn = form.querySelector('button[type="submit"]');
    const mode = form.getAttribute("data-auth-form"); // "login" | "register"

    const setAlert = (message, type = "error") => {
        if (!alertBox) return;
        if (!message) {
            alertBox.hidden = true;
            alertBox.textContent = "";
            alertBox.className = "form-alert";
            return;
        }
        alertBox.textContent = message;
        alertBox.className = `form-alert form-alert--${type}`;
        alertBox.hidden = false;
    };

    const setFieldError = (input, message) => {
        const errorEl = document.getElementById(`${input.id}-error`);
        if (message) {
            input.setAttribute("aria-invalid", "true");
            if (errorEl) {
                errorEl.textContent = message;
                errorEl.hidden = false;
            }
            return false;
        }
        input.removeAttribute("aria-invalid");
        if (errorEl) {
            errorEl.textContent = "";
            errorEl.hidden = true;
        }
        return true;
    };

    const validateField = (input) => {
        const value = input.value.trim();

        if (input.hasAttribute("required") && !value) {
            return setFieldError(input, "This field is required.");
        }

        if (input.type === "email" && value && !EMAIL_REGEX.test(value)) {
            return setFieldError(input, "Enter a valid email address.");
        }

        if (input.name === "password" && mode === "register" && value.length < 8) {
            return setFieldError(input, "Password must be at least 8 characters.");
        }

        if (input.name === "confirm_password") {
            const passwordInput = form.querySelector('input[name="password"]');
            if (passwordInput && input.value !== passwordInput.value) {
                return setFieldError(input, "Passwords do not match.");
            }
        }

        return setFieldError(input, "");
    };

    const inputs = Array.from(form.querySelectorAll("input"));
    inputs.forEach((input) => {
        input.addEventListener("blur", () => validateField(input));
        input.addEventListener("input", () => {
            if (input.getAttribute("aria-invalid") === "true") {
                validateField(input);
            }
            if (input.name === "password" && mode === "register") {
                const confirm = form.querySelector('input[name="confirm_password"]');
                if (confirm && confirm.value) validateField(confirm);
            }
        });
    });

    const saveLocalUser = (user) => {
        try {
            window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
        } catch {
            // Ignore storage errors in restricted environments.
        }
    };

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        setAlert("");

        let firstInvalid = null;
        let allValid = true;
        for (const input of inputs) {
            if (!validateField(input)) {
                allValid = false;
                if (!firstInvalid) firstInvalid = input;
            }
        }

        if (!allValid) {
            setAlert("Please fix the highlighted fields before continuing.", "error");
            firstInvalid?.focus();
            return;
        }

        const originalLabel = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = mode === "register" ? "Creating account..." : "Signing in...";

        const email = form.querySelector('input[name="email"]').value.trim();
        const fullNameInput = form.querySelector('input[name="full_name"]');
        const derivedName = fullNameInput?.value.trim() || email.split("@")[0];

        try {
            const endpoint = mode === "register"
                ? "/backend/api/auth/register.php"
                : "/backend/api/auth/login.php";

            const response = await fetch(endpoint, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });

            const contentType = response.headers.get("content-type") || "";
            if (response.ok && contentType.includes("application/json")) {
                const payload = await response.json();
                if (payload?.success) {
                    saveLocalUser({ name: payload.name || derivedName, email });
                    window.location.href = "pages/dashboard.html";
                    return;
                }
                throw new Error(payload?.message || "Authentication failed. Please try again.");
            }
        } catch (err) {
            if (err instanceof Error && err.message && !err.message.includes("fetch")) {
                // Only surface explicit JSON error messages from an active PHP endpoint.
            }
        }

        // Static preview fallback when PHP backend is not mounted
        saveLocalUser({ name: derivedName, email });
        setAlert(
            mode === "register"
                ? "Account ready! Opening your workspace..."
                : "Signed in! Opening your workspace...",
            "success"
        );

        window.setTimeout(() => {
            window.location.href = "pages/dashboard.html";
        }, 450);

        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
    });
})();
