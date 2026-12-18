/* ==========================================================================
   main.js — Shared App Shell Logic (Drawer, User Profile, Badges, Utilities)
   ========================================================================== */

(async () => {
    const user = await window.studentFlowAuth;
    if (!user) return;
    const api = window.StudentFlowAPI;

    const escapeHtml = (value) =>
        String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");

    const formatDueMeta = (isoDate, completed) => {
        if (!isoDate) return { label: "No due date", badgeClass: "badge" };
        if (completed) {
            const formatted = new Date(`${isoDate}T00:00:00`).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric"
            });
            return { label: `Done · ${formatted}`, badgeClass: "badge badge--success" };
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const target = new Date(`${isoDate}T00:00:00`);
        const diffDays = Math.round((target - today) / 86400000);

        if (diffDays < 0) {
            return { label: `Overdue (${Math.abs(diffDays)}d)`, badgeClass: "badge badge--danger" };
        }
        if (diffDays === 0) {
            return { label: "Due today", badgeClass: "badge badge--danger" };
        }
        if (diffDays === 1) {
            return { label: "Due tomorrow", badgeClass: "badge badge--warning" };
        }
        const formatted = target.toLocaleDateString(undefined, { month: "short", day: "numeric" });
        return {
            label: `Due ${formatted}`,
            badgeClass: diffDays <= 3 ? "badge badge--warning" : "badge"
        };
    };

    const priorityBadge = (priority) => {
        const map = {
            high: { label: "High", cls: "badge badge--danger" },
            medium: { label: "Medium", cls: "badge badge--warning" },
            low: { label: "Low", cls: "badge" }
        };
        return map[priority] || map.medium;
    };

    const refreshNavCounts = () => {
        if (!api) return;
        const listsCount = api.getLists().length;
        const pendingTasksCount = api.getTasks().filter((task) => !task.completed).length;

        document.querySelectorAll("[data-nav-lists-count]").forEach((el) => {
            el.textContent = String(listsCount);
        });
        document.querySelectorAll("[data-nav-tasks-count]").forEach((el) => {
            el.textContent = String(pendingTasksCount);
        });
    };

    const showDataError = (target, error) => {
        console.error("Supabase data request failed:", error);
        document.querySelectorAll("[data-nav-lists-count], [data-nav-tasks-count]").forEach((el) => {
            el.textContent = "—";
        });
        if (target) {
            target.innerHTML = `
                <div class="empty-state" role="alert">
                    <h3>Couldn’t sync your data</h3>
                    <p>Check your connection and reload. Your tasks and lists were not replaced with local data.</p>
                </div>
            `;
        }
    };

    window.StudentFlowUI = {
        escapeHtml,
        formatDueMeta,
        priorityBadge,
        refreshNavCounts,
        showDataError
    };

    const updateAccountElements = ({ name, email }) => {
        const displayName = name || "Profile unavailable";
        const initials = displayName
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() || "")
            .join("") || "?";
        document.querySelectorAll("[data-user-name]").forEach((el) => {
            el.textContent = displayName;
        });
        document.querySelectorAll("[data-user-email]").forEach((el) => {
            el.textContent = email || "";
        });
        document.querySelectorAll("[data-user-initials]").forEach((el) => {
            el.textContent = initials;
        });
    };

    let accountRequestVersion = 0;
    const syncAccountUI = async (accountUser) => {
        const requestVersion = ++accountRequestVersion;
        updateAccountElements({ name: "Loading profile…", email: accountUser?.email });

        try {
            if (!api?.getUser) throw new Error("Profile service is unavailable.");
            const profile = await api.getUser();
            if (requestVersion !== accountRequestVersion) return;
            updateAccountElements(profile);
        } catch (error) {
            if (requestVersion !== accountRequestVersion) return;

            if (error?.name === "AuthSessionError") {
                updateAccountElements({ name: "Session expired", email: "" });
                api?.clearUser();
                window.location.replace("../login.html");
                return;
            }

            console.error("Could not load the signed-in user's profile:", error);
            updateAccountElements({ name: "Profile unavailable", email: accountUser?.email });
        }
    };

    const initializeAppShell = () => {
        window.sb.auth.onAuthStateChange((event, session) => {
            if (session?.user) {
                // Defer Supabase requests until the auth callback has returned.
                Promise.resolve().then(async () => {
                    try {
                        await api?.initialize();
                        refreshNavCounts();
                        window.dispatchEvent(new Event("studentflow:data-refresh"));
                    } catch (error) {
                        showDataError(null, error);
                    }
                    await syncAccountUI(session.user);
                });
            } else if (event === "SIGNED_OUT" || event === "INITIAL_SESSION") {
                accountRequestVersion += 1;
                updateAccountElements({ name: "Signed out", email: "" });
                api?.clearUser();
                window.location.replace("../login.html");
            }
        });
        void syncAccountUI(user);

        api?.initialize()
            .then(refreshNavCounts)
            .catch((error) => showDataError(null, error));

        const sidebar = document.getElementById("app-sidebar");
        const backdrop = document.querySelector("[data-sidebar-backdrop]");
        const openBtn = document.querySelector("[data-menu-toggle]");
        const closeBtn = document.querySelector("[data-sidebar-close]");

        const setDrawerOpen = (open) => {
            if (!sidebar) return;
            sidebar.classList.toggle("is-open", open);
            backdrop?.classList.toggle("is-open", open);
            openBtn?.setAttribute("aria-expanded", String(open));
            if (open) {
                closeBtn?.focus();
            } else {
                openBtn?.focus();
            }
        };

        openBtn?.addEventListener("click", () => setDrawerOpen(true));
        closeBtn?.addEventListener("click", () => setDrawerOpen(false));
        backdrop?.addEventListener("click", () => setDrawerOpen(false));

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && sidebar?.classList.contains("is-open")) {
                setDrawerOpen(false);
            }
        });

        document.querySelectorAll("[data-logout]").forEach((btn) => {
            btn.addEventListener("click", async () => {
                btn.disabled = true;
                try {
                    const { error } = await window.sb.auth.signOut();
                    if (error) throw error;

                    api?.clearUser();
                    window.location.href = "../login.html";
                } catch (error) {
                    console.error("Sign out failed:", error);
                    btn.disabled = false;
                }
            });
        });
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializeAppShell, { once: true });
    } else {
        initializeAppShell();
    }
})();
