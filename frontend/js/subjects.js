/* ==========================================================================
   subjects.js — Subjects Page CRUD, Search Filter, & Progress Cards
   ========================================================================== */

(() => {
    const api = window.StudentFlowAPI;
    const ui = window.StudentFlowUI;
    if (!api || !ui) return;

    const grid = document.querySelector("[data-subjects-grid]");
    const searchInput = document.querySelector("[data-subjects-search]");
    const modal = document.getElementById("subject-modal");
    const form = document.getElementById("subject-form");
    const modalTitle = document.getElementById("subject-modal-title");

    let searchQuery = "";

    const renderSubjects = () => {
        if (!grid) return;
        const subjects = api.getSubjects();
        const tasks = api.getTasks();

        const filtered = subjects.filter((s) => {
            if (!searchQuery) return true;
            const q = searchQuery.toLowerCase();
            return (
                s.code.toLowerCase().includes(q) ||
                s.name.toLowerCase().includes(q) ||
                (s.instructor || "").toLowerCase().includes(q)
            );
        });

        if (!filtered.length) {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <h3>${subjects.length ? "No matching subjects" : "No subjects yet"}</h3>
                    <p>${
                        subjects.length
                            ? "Try clearing your search filter to see all enrolled subjects."
                            : "Add your semester courses to organize assignments and track completion per class."
                    }</p>
                    ${
                        subjects.length
                            ? ""
                            : '<button type="button" class="btn btn--primary btn--sm" data-add-subject>Add your first subject</button>'
                    }
                </div>
            `;
            ui.refreshNavCounts();
            return;
        }

        grid.innerHTML = filtered
            .map((subj) => {
                const subjTasks = tasks.filter((t) => t.subjectId === subj.id);
                const done = subjTasks.filter((t) => t.completed).length;
                const pending = subjTasks.length - done;
                const pct = subjTasks.length ? Math.round((done / subjTasks.length) * 100) : 0;

                return `
                    <article class="subject-card">
                        <div class="subject-card__header">
                            <span class="subject-code">
                                <span class="subject-dot" style="background:${ui.escapeHtml(subj.color || "#6d5ce8")}"></span>
                                ${ui.escapeHtml(subj.code)}
                            </span>
                            <span class="badge">${pending} pending</span>
                        </div>

                        <div>
                            <h2 class="subject-card__title">${ui.escapeHtml(subj.name)}</h2>
                            <p class="subject-card__instructor">${ui.escapeHtml(subj.instructor || "Instructor not set")}</p>
                        </div>

                        <div class="subject-progress">
                            <div class="subject-progress__labels">
                                <span>Task progress</span>
                                <span>${done}/${subjTasks.length} (${pct}%)</span>
                            </div>
                            <div class="progress-track" aria-hidden="true">
                                <div class="progress-fill" style="width:${pct}%"></div>
                            </div>
                        </div>

                        <div class="subject-card__footer">
                            <button type="button" class="btn btn--secondary btn--sm" data-edit-subject="${ui.escapeHtml(subj.id)}">Edit</button>
                            <button type="button" class="btn btn--danger btn--sm" data-delete-subject="${ui.escapeHtml(subj.id)}">Remove</button>
                        </div>
                    </article>
                `;
            })
            .join("");

        ui.refreshNavCounts();
    };

    const openSubjectModal = (subject = null) => {
        if (!modal || !form) return;
        form.reset();
        form.elements.id.value = subject?.id || "";
        form.elements.code.value = subject?.code || "";
        form.elements.name.value = subject?.name || "";
        form.elements.instructor.value = subject?.instructor || "";
        form.elements.color.value = subject?.color || "#6d5ce8";
        if (modalTitle) modalTitle.textContent = subject ? "Edit subject" : "Add subject";
        modal.showModal();
    };

    document.addEventListener("click", (event) => {
        if (event.target.closest("[data-add-subject]")) {
            openSubjectModal(null);
            return;
        }
        const editBtn = event.target.closest("[data-edit-subject]");
        if (editBtn) {
            const id = editBtn.getAttribute("data-edit-subject");
            const subj = api.getSubjects().find((item) => item.id === id);
            if (subj) openSubjectModal(subj);
            return;
        }
        const delBtn = event.target.closest("[data-delete-subject]");
        if (delBtn) {
            const id = delBtn.getAttribute("data-delete-subject");
            api.deleteSubject(id);
            renderSubjects();
        }
    });

    modal?.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => modal.close());
    });

    form?.addEventListener("submit", (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const code = String(data.get("code") || "").trim();
        const name = String(data.get("name") || "").trim();
        if (!code || !name) return;

        api.saveSubject({
            id: String(data.get("id") || "") || undefined,
            code,
            name,
            instructor: String(data.get("instructor") || "").trim(),
            color: String(data.get("color") || "#6d5ce8")
        });
        modal.close();
        renderSubjects();
    });

    searchInput?.addEventListener("input", (event) => {
        searchQuery = event.target.value.trim();
        renderSubjects();
    });

    renderSubjects();
})();
