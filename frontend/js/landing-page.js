(() => {
        const toggle = document.getElementById("how-it-works-toggle");
        const steps = document.getElementById("how-it-works-steps");
        if (!toggle || !steps) return;

        toggle.addEventListener("click", () => {
            const isExpanded = toggle.getAttribute("aria-expanded") === "true";
            const nextState = !isExpanded;
            toggle.setAttribute("aria-expanded", String(nextState));
            toggle.textContent = nextState ? "Hide workflow" : "See 3-step workflow";
            steps.hidden = !nextState;
        });
    })();