(() => {
    const USER_STORAGE_KEY = "student-flow-user";
    const guestItems = document.querySelectorAll("[data-guest-only]");
    const userItems = document.querySelectorAll("[data-user-only]");
    const cta = document.getElementById("get-started-card");

    // Show or hide buttons depending on login state
    const updateAuthButtons = (session) => {
        const loggedIn = Boolean(session);
        guestItems.forEach((el) => (el.hidden = loggedIn));
        userItems.forEach((el) => (el.hidden = !loggedIn));
        if (cta) {
            cta.setAttribute("aria-labelledby", loggedIn ? "signed-in-cta-title" : "cta-title");
        }
    };

    if (!window.sb?.auth) {
        console.error("Supabase client not found. Check your script order.");
        updateAuthButtons(null);
        return;
    }

    // Runs on page load, and again on every login or logout
    window.sb.auth.onAuthStateChange((_event, session) => {
        updateAuthButtons(session);
    });

    // Log out
    document.querySelectorAll("[data-logout]").forEach((btn) => {
        btn.addEventListener("click", async () => {
            btn.disabled = true;
            try {
                const { error } = await window.sb.auth.signOut();
                try {
                    localStorage.removeItem(USER_STORAGE_KEY);
                } catch {
                    // Ignore storage errors
                }

                if (error) {
                    alert("Could not log out. Please try again.");
                }
            } catch {
                try {
                    localStorage.removeItem(USER_STORAGE_KEY);
                } catch {
                    // Ignore storage errors
                }
                alert("Could not log out. Please try again.");
            } finally {
                btn.disabled = false;
            }
        });
    });
})();
