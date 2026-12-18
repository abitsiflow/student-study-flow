/* ==========================================================================
   subjects.js — Task Lists CRUD, Search Filter, & Completion Cards
   ========================================================================== */
(async () => {
    const user = await window.studentFlowAuth;
    if (!user) return;
    
    const api = window.StudentFlowAPI;
    const ui = window.StudentFlowUI;
    if (!api || !ui) return;

    const grid = document.querySelector("[data-lists-grid]");
    const searchInput = document.querySelector("[data-lists-search]");
    const modal = document.getElementById("list-modal");
    const form = document.getElementById("list-form");
    const modalTitle = document.getElementById("list-modal-title");

    try {
        await api.initialize();
    } catch (error) {
        ui.showDataError(grid, error);
        return;
    }

    let searchQuery = "";

    const renderLists = () => {
        if (!grid) return;
        const lists = api.getLists();
        const tasks = api.getTasks();

        const filtered = lists.filter((list) => {
            if (!searchQuery) return true;
            const q = searchQuery.toLowerCase();
            return (
                (list.tag || "").toLowerCase().includes(q) ||
                list.name.toLowerCase().includes(q) ||
                (list.description || "").toLowerCase().includes(q)
            );
        });

        if (!filtered.length) {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <h3>${lists.length ? "No matching task lists" : "No task lists yet"}</h3>
                    <p>${
                        lists.length
                            ? "Try clearing your search filter to see all your lists."
                            : "Create custom lists like Homework, Exam Prep, or Projects to group your tasks."
                    }</p>
                    ${
                        lists.length
                            ? ""
                            : '<button type="button" class="btn btn--primary btn--sm" data-add-list>Create your first list</button>'
                    }
                </div>
            `;
            ui.refreshNavCounts();
            return;
        }

        grid.innerHTML = filtered
            .map((list) => {
                const listTasks = tasks.filter((t) => t.listId === list.id);
                const done = listTasks.filter((t) => t.completed).length;
                const pending = listTasks.length - done;
                const pct = listTasks.length ? Math.round((done / listTasks.length) * 100) : 0;

                return `
                    <article class="subject-card">
                        <div class="subject-card__header">
                            <span class="subject-code">
                                <span class="subject-dot" style="background:${ui.escapeHtml(list.color || "#6d5ce8")}"></span>
                                ${ui.escapeHtml(list.tag || "LIST")}
                            </span>
                            <span class="badge">${pending} open</span>
                        </div>

                        <div>
                            <h2 class="subject-card__title">${ui.escapeHtml(list.name)}</h2>
                            <p class="subject-card__desc">${ui.escapeHtml(list.description || "Personal task list")}</p>
                        </div>

                        <div class="subject-progress">
                            <div class="subject-progress__labels">
                                <span>Completion</span>
                                <span>${done}/${listTasks.length} (${pct}%)</span>
                            </div>
                            <div class="progress-track" aria-hidden="true">
                                <div class="progress-fill" style="width:${pct}%"></div>
                            </div>
                        </div>

                        <div class="subject-card__footer">
                            <a class="panel__link" href="tasks.html?list=${encodeURIComponent(list.id)}">View tasks &rarr;</a>
                            <div class="task-row__actions">
                                <button type="button" class="btn btn--secondary btn--sm" data-edit-list="${ui.escapeHtml(list.id)}">Edit</button>
                                <button type="button" class="btn btn--danger btn--sm" data-delete-list="${ui.escapeHtml(list.id)}">Delete</button>
                            </div>
                        </div>
                    </article>
                `;
            })
            .join("");

        ui.refreshNavCounts();
    };

    const openListModal = (list = null) => {
        if (!modal || !form) return;
        form.reset();
        form.elements.id.value = list?.id || "";
        form.elements.tag.value = list?.tag || "";
        form.elements.name.value = list?.name || "";
        form.elements.description.value = list?.description || "";
        form.elements.color.value = list?.color || "#6d5ce8";
        if (modalTitle) modalTitle.textContent = list ? "Edit task list" : "Create task list";
        modal.showModal();
    };

    document.addEventListener("click", async (event) => {
        if (event.target.closest("[data-add-list]")) {
            openListModal(null);
            return;
        }
        const editBtn = event.target.closest("[data-edit-list]");
        if (editBtn) {
            const id = editBtn.getAttribute("data-edit-list");
            const list = api.getLists().find((item) => item.id === id);
            if (list) openListModal(list);
            return;
        }
        const delBtn = event.target.closest("[data-delete-list]");
        if (delBtn) {
            const id = delBtn.getAttribute("data-delete-list");
            try {
                await api.deleteList(id);
                renderLists();
            } catch (error) {
                ui.showDataError(grid, error);
            }
        }
    });

    modal?.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => modal.close());
    });

    form?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const tag = String(data.get("tag") || "").trim();
        const name = String(data.get("name") || "").trim();
        if (!tag || !name) return;

        try {
            await api.saveList({
                id: String(data.get("id") || "") || undefined,
                tag,
                name,
                description: String(data.get("description") || "").trim(),
                color: String(data.get("color") || "#6d5ce8")
            });
            modal.close();
            renderLists();
        } catch (error) {
            ui.showDataError(grid, error);
        }
    });

    searchInput?.addEventListener("input", (event) => {
        searchQuery = event.target.value.trim();
        renderLists();
    });

    window.addEventListener("studentflow:data-refresh", renderLists);

    renderLists();
})();
