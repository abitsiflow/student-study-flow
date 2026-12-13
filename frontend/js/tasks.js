/* ==========================================================================
   tasks.js — Tasks Page CRUD, Search, Multi-Filter & Completion Toggles
   ========================================================================== */

(() => {
    const api = window.StudentFlowAPI;
    const ui = window.StudentFlowUI;
    if (!api || !ui) return;

    const container = document.querySelector("[data-tasks-container]");
    const searchInput = document.querySelector("[data-tasks-search]");
    const statusFilter = document.querySelector("[data-tasks-status]");
    const subjectFilter = document.querySelector("[data-tasks-subject]");
    const priorityFilter = document.querySelector("[data-tasks-priority]");

    const modal = document.getElementById("task-modal");
    const form = document.getElementById("task-form");
    const modalTitle = document.getElementById("task-modal-title");
    const modalSubjectSelect = document.getElementById("task-subject");

    const populateSubjectSelects = () => {
        const subjects = api.getSubjects();
        if (subjectFilter) {
            const current = subjectFilter.value;
            subjectFilter.innerHTML =
                `<option value="all">All subjects</option>` +
                subjects
                    .map((s) => `<option value="${ui.escapeHtml(s.id)}">${ui.escapeHtml(s.code)}</option>`)
                    .join("");
            subjectFilter.value = current || "all";
        }
        if (modalSubjectSelect) {
            modalSubjectSelect.innerHTML =
                `<option value="">General (no subject)</option>` +
                subjects
                    .map((s) => `<option value="${ui.escapeHtml(s.id)}">${ui.escapeHtml(s.code)} — ${ui.escapeHtml(s.name)}</option>`)
                    .join("");
        }
    };

    const renderTasks = () => {
        if (!container) return;
        const subjects = api.getSubjects();
        const subjectMap = new Map(subjects.map((s) => [s.id, s]));
        const allTasks = api.getTasks();

        const query = (searchInput?.value || "").trim().toLowerCase();
        const status = statusFilter?.value || "all";
        const subjId = subjectFilter?.value || "all";
        const prio = priorityFilter?.value || "all";

        const filtered = allTasks
            .filter((t) => {
                if (status === "pending" && t.completed) return false;
                if (status === "completed" && !t.completed) return false;
                if (subjId !== "all" && t.subjectId !== subjId) return false;
                if (prio !== "all" && t.priority !== prio) return false;
                if (query) {
                    const subj = subjectMap.get(t.subjectId);
                    const haystack = `${t.title} ${t.notes || ""} ${subj?.code || ""} ${subj?.name || ""}`.toLowerCase();
                    if (!haystack.includes(query)) return false;
                }
                return true;
            })
            .sort((a, b) => {
                if (a.completed !== b.completed) return a.completed ? 1 : -1;
                return (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31");
            });

        if (!filtered.length) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>${allTasks.length ? "No matching tasks" : "No tasks yet"}</h3>
                    <p>${
                        allTasks.length
                            ? "Try adjusting your search or filter selections."
                            : "Create your first assignment or study task to start tracking deadlines."
                    }</p>
                    ${
                        allTasks.length
                            ? ""
                            : '<button type="button" class="btn btn--primary btn--sm" data-add-task>Add your first task</button>'
                    }
                </div>
            `;
            ui.refreshNavCounts();
            return;
        }

        container.innerHTML = `<ul class="task-list">${filtered
            .map((task) => {
                const subj = subjectMap.get(task.subjectId);
                const dueMeta = ui.formatDueMeta(task.dueDate, task.completed);
                const prioMeta = ui.priorityBadge(task.priority);

                return `
                    <li class="task-row ${task.completed ? "is-completed" : ""}">
                        <label class="task-check" aria-label="Mark ${ui.escapeHtml(task.title)} as ${task.completed ? "pending" : "completed"}">
                            <input type="checkbox" ${task.completed ? "checked" : ""} data-toggle-task="${ui.escapeHtml(task.id)}">
                        </label>
                        <div class="task-row__content">
                            <span class="task-row__title">${ui.escapeHtml(task.title)}</span>
                            ${task.notes ? `<span class="task-row__notes">${ui.escapeHtml(task.notes)}</span>` : ""}
                            <div class="task-row__meta">
                                ${subj ? `<span class="badge badge--primary">${ui.escapeHtml(subj.code)}</span>` : ""}
                                <span class="${dueMeta.badgeClass}">${ui.escapeHtml(dueMeta.label)}</span>
                                <span class="${prioMeta.cls}">${ui.escapeHtml(prioMeta.label)}</span>
                            </div>
                        </div>
                        <div class="task-row__actions">
                            <button type="button" class="btn btn--secondary btn--sm" data-edit-task="${ui.escapeHtml(task.id)}">Edit</button>
                            <button type="button" class="btn btn--danger btn--sm" data-delete-task="${ui.escapeHtml(task.id)}">Delete</button>
                        </div>
                    </li>
                `;
            })
            .join("")}</ul>`;

        ui.refreshNavCounts();
    };

    const openTaskModal = (task = null) => {
        if (!modal || !form) return;
        populateSubjectSelects();
        form.reset();
        form.elements.id.value = task?.id || "";
        form.elements.title.value = task?.title || "";
        form.elements.subjectId.value = task?.subjectId || "";
        form.elements.dueDate.value = task?.dueDate || "";
        form.elements.priority.value = task?.priority || "medium";
        form.elements.notes.value = task?.notes || "";
        if (modalTitle) modalTitle.textContent = task ? "Edit task" : "Add task";
        modal.showModal();
    };

    document.addEventListener("click", (event) => {
        if (event.target.closest("[data-add-task]")) {
            openTaskModal(null);
            return;
        }
        const editBtn = event.target.closest("[data-edit-task]");
        if (editBtn) {
            const id = editBtn.getAttribute("data-edit-task");
            const task = api.getTasks().find((item) => item.id === id);
            if (task) openTaskModal(task);
            return;
        }
        const delBtn = event.target.closest("[data-delete-task]");
        if (delBtn) {
            api.deleteTask(delBtn.getAttribute("data-delete-task"));
            renderTasks();
        }
    });

    container?.addEventListener("change", (event) => {
        const checkbox = event.target.closest("[data-toggle-task]");
        if (!checkbox) return;
        api.toggleTask(checkbox.getAttribute("data-toggle-task"));
        renderTasks();
    });

    modal?.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => modal.close());
    });

    form?.addEventListener("submit", (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const title = String(data.get("title") || "").trim();
        if (!title) return;

        const existingId = String(data.get("id") || "");
        const existing = existingId ? api.getTasks().find((t) => t.id === existingId) : null;

        api.saveTask({
            id: existingId || undefined,
            title,
            subjectId: String(data.get("subjectId") || ""),
            dueDate: String(data.get("dueDate") || ""),
            priority: String(data.get("priority") || "medium"),
            notes: String(data.get("notes") || "").trim(),
            completed: existing ? existing.completed : false
        });
        modal.close();
        renderTasks();
    });

    [searchInput, statusFilter, subjectFilter, priorityFilter].forEach((control) => {
        control?.addEventListener("input", renderTasks);
        control?.addEventListener("change", renderTasks);
    });

    populateSubjectSelects();
    renderTasks();
})();
