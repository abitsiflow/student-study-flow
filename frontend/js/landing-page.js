(() => {
    const toggle = document.getElementById("how-it-works-toggle");
    const steps = document.getElementById("how-it-works-steps");

    if (toggle && steps) {
        toggle.addEventListener("click", () => {
            const isExpanded = toggle.getAttribute("aria-expanded") === "true";
            const nextState = !isExpanded;
            toggle.setAttribute("aria-expanded", String(nextState));
            toggle.textContent = nextState ? "Hide workflow" : "See 3-step workflow";
            steps.hidden = !nextState;
        });
    }

    const hero = document.querySelector(".hero");
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const finePointer = window.matchMedia?.("(hover: hover) and (pointer: fine)")?.matches;

    if (!hero || reducedMotion || !finePointer) return;

    let frameId = null;
    let pendingClientX = 0;

    const applyGlowOffset = () => {
        frameId = null;
        const rect = hero.getBoundingClientRect();
        if (!rect.width) return;

        const normalizedX = Math.max(-0.5, Math.min(0.5, (pendingClientX - rect.left) / rect.width - 0.5));
        const maxShift = Math.min(rect.width * 0.28, 220);
        const shiftPx = normalizedX * maxShift;

        hero.style.setProperty("--hero-glow-x", `${shiftPx.toFixed(1)}px`);
        hero.style.setProperty("--hero-glow-opacity", "0.9");
    };

    hero.addEventListener("pointermove", (event) => {
        if (event.pointerType && event.pointerType !== "mouse") return;
        pendingClientX = event.clientX;
        if (frameId === null) {
            frameId = window.requestAnimationFrame(applyGlowOffset);
        }
    });

    hero.addEventListener("pointerleave", () => {
        if (frameId !== null) {
            window.cancelAnimationFrame(frameId);
            frameId = null;
        }
        hero.style.setProperty("--hero-glow-x", "0px");
        hero.style.setProperty("--hero-glow-opacity", "0.55");
    });
})();
