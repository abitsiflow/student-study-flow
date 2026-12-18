/* ==========================================================================
   profile.js — Load and save the authenticated user's display profile
   ========================================================================== */

(async () => {
    const form = document.getElementById("profile-form");
    if (!form) return;

    const nameInput = form.elements.namedItem("full_name");
    const emailInput = form.elements.namedItem("email");
    const saveButton = form.querySelector("[data-profile-save]");
    const message = document.querySelector("[data-profile-message]");
    let profileUserId = "";

    const setMessage = (text, state = "info") => {
        if (!message) return;
        message.textContent = text;
        message.dataset.state = state;
        message.setAttribute("role", state === "error" ? "alert" : "status");
        message.setAttribute("aria-live", state === "error" ? "assertive" : "polite");
    };

    const setFormDisabled = (disabled) => {
        nameInput.disabled = disabled;
        emailInput.disabled = disabled;
        saveButton.disabled = disabled;
    };

    const updateVisibleName = (name) => {
        const initials = name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() || "")
            .join("") || "?";

        document.querySelectorAll("[data-user-name]").forEach((element) => {
            element.textContent = name;
        });
        document.querySelectorAll("[data-user-initials]").forEach((element) => {
            element.textContent = initials;
        });
    };

    const readProfile = (userId) => window.sb
        .from("profiles")
        .select("id, full_name")
        .eq("id", userId)
        .maybeSingle();

    const initialAuthUser = await window.studentFlowAuth;
    if (!initialAuthUser) return;

    try {
        const profile = await window.StudentFlowAPI.getUser();
        profileUserId = profile.id;
        nameInput.value = profile.status === "ready" ? profile.name : "";
        emailInput.value = profile.email || initialAuthUser.email || "";
        setFormDisabled(false);

        if (profile.status === "missing") {
            setMessage("Your profile is not set up yet. Add your name and save to create it.");
        } else if (profile.status === "missing-name") {
            setMessage("Add your full name to complete your profile.");
        } else {
            setMessage("Your profile is ready.");
        }
    } catch (error) {
        console.error("Could not load profile settings:", error);
        setMessage("We couldn't load your profile. Refresh the page and try again.", "error");
        if (error?.name === "AuthSessionError") {
            window.location.replace("../login.html");
        }
        return;
    }

    nameInput.addEventListener("input", () => {
        nameInput.setCustomValidity("");
        nameInput.removeAttribute("aria-invalid");
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const fullName = nameInput.value.trim();

        if (fullName.length < 2 || fullName.length > 100) {
            nameInput.setCustomValidity("Enter a name between 2 and 100 characters.");
            nameInput.setAttribute("aria-invalid", "true");
            nameInput.reportValidity();
            return;
        }

        nameInput.setCustomValidity("");
        nameInput.removeAttribute("aria-invalid");
        const originalButtonText = saveButton.textContent;
        saveButton.disabled = true;
        saveButton.textContent = "Saving…";
        setMessage("Saving your profile…");

        try {
            const { data: authData, error: authError } = await window.sb.auth.getUser();
            const user = authData?.user;
            if (authError || !user) {
                window.location.replace("../login.html");
                return;
            }

            if (profileUserId && user.id !== profileUserId) {
                window.location.reload();
                return;
            }

            const { data: existingProfile, error: readError } = await readProfile(user.id);
            if (readError) throw readError;

            if (existingProfile) {
                const { error: updateError } = await window.sb
                    .from("profiles")
                    .update({ full_name: fullName })
                    .eq("id", user.id);
                if (updateError) throw updateError;
            } else {
                const { error: insertError } = await window.sb.from("profiles").insert({
                    id: user.id,
                    full_name: fullName,
                    email_address: user.email
                });
                if (insertError) throw insertError;
            }

            const { data: savedProfile, error: verifyError } = await readProfile(user.id);
            if (verifyError) throw verifyError;
            if (savedProfile?.full_name?.trim() !== fullName) {
                throw new Error("The profile was not updated. Check the profiles table's RLS policies.");
            }

            // Keep Auth metadata aligned for accounts whose profile row may need rebuilding later.
            const { error: metadataError } = await window.sb.auth.updateUser({
                data: { full_name: fullName }
            });
            nameInput.value = fullName;
            updateVisibleName(fullName);

            if (metadataError) {
                console.warn("Profile saved, but Auth metadata could not be updated:", metadataError);
                setMessage("Name saved to your profile. Account metadata could not be refreshed.", "warning");
            } else {
                setMessage("Your name has been updated across StudentFlow.", "success");
            }
        } catch (error) {
            console.error("Could not save profile settings:", error);
            setMessage("We couldn't save your name. Check your connection and profile permissions, then try again.", "error");
        } finally {
            saveButton.disabled = false;
            saveButton.textContent = originalButtonText;
        }
    });
})();
