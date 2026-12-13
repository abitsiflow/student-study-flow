(() => {
    const storageKey = "student-flow-theme";
    const root = document.documentElement;
    const colorScheme = window.matchMedia?.("(prefers-color-scheme: dark)");

    const readPreference = () => {
        try {
            const savedTheme = window.localStorage.getItem(storageKey);
            return savedTheme === "dark" || savedTheme === "light" ? savedTheme : null;
        } catch {
            return null;
        }
    };

    const savePreference = (theme) => {
        try {
            window.localStorage.setItem(storageKey, theme);
        } catch {
            // The toggle still works for the current session when storage is unavailable.
        }
    };

    const getInitialTheme = () => readPreference() ?? (colorScheme?.matches ? "dark" : "light");
    root.dataset.theme = getInitialTheme();
    root.style.colorScheme = root.dataset.theme;

    let toggle;

    const iconMarkup = (theme) => theme === "dark"
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.6 8.6 0 1 0 20.2 15.1Z"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';

    const updateToggle = () => {
        if (!toggle) return;

        const isDark = root.dataset.theme === "dark";
        const nextLabel = isDark ? "Light" : "Dark";
        toggle.setAttribute("aria-label", `Switch to ${nextLabel.toLowerCase()} mode`);
        toggle.setAttribute("aria-pressed", String(isDark));
        toggle.innerHTML = `<span class="theme-toggle__icon">${iconMarkup(isDark ? "dark" : "light")}</span><span class="theme-toggle__label">${nextLabel}</span>`;
    };

    const applyTheme = (theme, { animate = false, save = false } = {}) => {
        if (animate) {
            root.classList.add("theme-transition");
            window.setTimeout(() => root.classList.remove("theme-transition"), 360);
        }

        root.dataset.theme = theme;
        root.style.colorScheme = theme;
        if (save) savePreference(theme);
        updateToggle();
    };

    const mountToggle = () => {
        if (document.querySelector(".theme-toggle")) return;

        const slot = document.querySelector("[data-theme-slot]");
        toggle = document.createElement("button");
        toggle.className = slot ? "theme-toggle" : "theme-toggle theme-toggle--floating";
        toggle.type = "button";
        toggle.addEventListener("click", () => {
            const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
            applyTheme(nextTheme, { animate: true, save: true });
            toggle.classList.remove("is-animating");
            void toggle.offsetWidth;
            toggle.classList.add("is-animating");
        });
        toggle.addEventListener("animationend", () => toggle.classList.remove("is-animating"));

        if (slot) {
            slot.append(toggle);
        } else {
            document.body.append(toggle);
        }

        updateToggle();
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mountToggle, { once: true });
    } else {
        mountToggle();
    }

    colorScheme?.addEventListener("change", (event) => {
        if (!readPreference()) applyTheme(event.matches ? "dark" : "light", { animate: true });
    });

    window.addEventListener("storage", (event) => {
        if (event.key !== storageKey && event.key !== null) return;
        const savedTheme = readPreference();
        applyTheme(savedTheme ?? (colorScheme?.matches ? "dark" : "light"), { animate: true });
    });
})();
