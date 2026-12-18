/* ==========================================================================
   tasks.js — My Tasks CRUD, Quick-Add Bar, Multi-Filter, & Completion Toggles
   ========================================================================== */

(async () => {
    const user = await window.studentFlowAuth;
    if (!user) return;
    
    const api = window.StudentFlowAPI;
    const ui = window.StudentFlowUI;
    if (!api || !ui) return;

    const container = document.querySelector("[data-tasks-container]");
    const summaryEl = document.querySelector("[data-tasks-summary]");
    const clearCompletedBtn = document.querySelector("[data-clear-completed]");
    const quickAddForm = document.querySelector("[data-quick-add-form]");
    const quickListSelect = document.getElementById("quick-list");

    try {
        await api.initialize();
    } catch (error) {
        ui.showDataError(container, error);
        return;
    }

    const searchInput = document.querySelector("[data-tasks-search]");
    const statusFilter = document.querySelector("[data-tasks-status]");
    const listFilter = document.querySelector("[data-tasks-list-filter]");
    const priorityFilter = document.querySelector("[data-tasks-priority]");

    const modal = document.getElementById("task-modal");
    const form = document.getElementById("task-form");
    const modalTitle = document.getElementById("task-modal-title");
    const modalListSelect = document.getElementById("task-list");

    const populateListSelects = () => {
        const lists = api.getLists();
        const optionsHtml = lists
            .map((l) => `<option value="${ui.escapeHtml(l.id)}">${ui.escapeHtml(l.name)}</option>`)
            .join("");

        if (listFilter) {
            const current = listFilter.value;
            listFilter.innerHTML = `<option value="all">All lists</option>${optionsHtml}`;
            if (current && [...listFilter.options].some((o) => o.value === current)) {
                listFilter.value = current;
            }
        }

        if (quickListSelect) {
            const currentQuick = quickListSelect.value;
            quickListSelect.innerHTML = `<option value="">Inbox</option>${optionsHtml}`;
            if (currentQuick && [...quickListSelect.options].some((o) => o.value === currentQuick)) {
                quickListSelect.value = currentQuick;
            }
        }

        if (modalListSelect) {
            modalListSelect.innerHTML = `<option value="">Inbox (no list)</option>${optionsHtml}`;
        }
    };

    const renderTasks = () => {
        if (!container) return;
        const lists = api.getLists();
        const listMap = new Map(lists.map((l) => [l.id, l]));
        const allTasks = api.getTasks();

        const completedTotal = allTasks.filter((t) => t.completed).length;
        const pendingTotal = allTasks.length - completedTotal;
        if (summaryEl) {
            summaryEl.textContent = `${pendingTotal} open · ${completedTotal} completed`;
        }
        if (clearCompletedBtn) {
            clearCompletedBtn.hidden = completedTotal === 0;
        }

        const query = (searchInput?.value || "").trim().toLowerCase();
        const status = statusFilter?.value || "all";
        const listId = listFilter?.value || "all";
        const prio = priorityFilter?.value || "all";

        const filtered = allTasks
            .filter((t) => {
                if (status === "pending" && t.completed) return false;
                if (status === "completed" && !t.completed) return false;
                if (listId !== "all" && t.listId !== listId) return false;
                if (prio !== "all" && t.priority !== prio) return false;
                if (query) {
                    const list = listMap.get(t.listId);
                    const haystack = `${t.title} ${t.notes || ""} ${list?.tag || ""} ${list?.name || ""}`.toLowerCase();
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
                            ? "Try clearing or changing your search and filter selections."
                            : "Use the quick add bar above to capture your first study task."
                    }</p>
                    ${
                        allTasks.length
                            ? ""
                            : '<button type="button" class="btn btn--primary btn--sm" data-add-task>Add a task</button>'
                    }
                </div>
            `;
            ui.refreshNavCounts();
            return;
        }

        container.innerHTML = `<ul class="task-list">${filtered
            .map((task) => {
                const list = listMap.get(task.listId);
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
                                ${list ? `<span class="badge badge--primary">${ui.escapeHtml(list.tag || list.name)}</span>` : ""}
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

    const getLocalToday = () => {
        const today = new Date();

        return [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");
    };

    const validateDueDate = (dateInput) => {
        if (!dateInput) return true;

        const today = getLocalToday();

        if (dateInput.value && dateInput.value < today) {
            dateInput.setCustomValidity("Due date cannot be in the past.");
            dateInput.reportValidity();
            return false;
        }

        dateInput.setCustomValidity("");
        return true;
    };

    const openTaskModal = (task = null) => {
        if (!modal || !form) return;
        populateListSelects();
        form.reset();
        
        form.elements.dueDate.value = new Date().toISOString().split("T")[0]; // Preventing selecting past dates

        form.elements.id.value = task?.id || "";
        form.elements.title.value = task?.title || "";
        form.elements.listId.value = task?.listId || (listFilter?.value !== "all" ? listFilter.value : "");
        form.elements.dueDate.value = task?.dueDate || "";
        form.elements.priority.value = task?.priority || "medium";
        form.elements.notes.value = task?.notes || "";
        form.elements.dueDate.min = getLocalToday(); // Preventing selecting past dates
        if (modalTitle) modalTitle.textContent = task ? "Edit task" : "Add task";
        modal.showModal();
    };

    quickAddForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const data = new FormData(quickAddForm);
        const title = String(data.get("title") || "").trim();
        if (!title) return;

        const dueDateInput = quickAddForm.elements.dueDate;

        if (!validateDueDate(dueDateInput)) return;

        const dueDate = String(data.get("dueDate") || "");

        const today = new Date();
        const localToday = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, "0"),
            String(today.getDate()).padStart(2, "0")
        ].join("-");

        if (dueDate && dueDate < localToday) {
            quickAddForm.elements.dueDate.setCustomValidity(
                "Due date cannot be in the past."
            );
            quickAddForm.elements.dueDate.reportValidity();
            return;
        }

        quickAddForm.elements.dueDate.setCustomValidity("");


        try {
            await api.saveTask({
                title,
                listId: String(data.get("listId") || ""),
                dueDate: String(data.get("dueDate") || ""),
                priority: String(data.get("priority") || "medium"),
                notes: ""
            });
            quickAddForm.reset();
            if (listFilter && listFilter.value !== "all" && quickListSelect) {
                quickListSelect.value = listFilter.value;
            }
            renderTasks();
        } catch (error) {
            ui.showDataError(container, error);
        }
    });

    clearCompletedBtn?.addEventListener("click", async () => {
        try {
            await api.clearCompletedTasks();
            renderTasks();
        } catch (error) {
            ui.showDataError(container, error);
        }
    });

    document.addEventListener("click", async (event) => {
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
            try {
                await api.deleteTask(delBtn.getAttribute("data-delete-task"));
                renderTasks();
            } catch (error) {
                ui.showDataError(container, error);
            }
        }
    });

    container?.addEventListener("change", async (event) => {
        const checkbox = event.target.closest("[data-toggle-task]");
        if (!checkbox) return;
        try {
            await api.toggleTask(checkbox.getAttribute("data-toggle-task"));
            renderTasks();
        } catch (error) {
            ui.showDataError(container, error);
        }
    });

    modal?.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => modal.close());
    });

    form?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const title = String(data.get("title") || "").trim();
        if (!title) return;

        const dueDateInput = form.elements.dueDate;

        if (!validateDueDate(dueDateInput)) return;

        const existingId = String(data.get("id") || "");
        const existing = existingId ? api.getTasks().find((t) => t.id === existingId) : null;

        try {
            await api.saveTask({
                id: existingId || undefined,
                title,
                listId: String(data.get("listId") || ""),
                dueDate: String(data.get("dueDate") || ""),
                priority: String(data.get("priority") || "medium"),
                notes: String(data.get("notes") || "").trim(),
                completed: existing ? existing.completed : false
            });
            modal.close();
            renderTasks();
        } catch (error) {
            ui.showDataError(container, error);
        }
    });

    [searchInput, statusFilter, listFilter, priorityFilter].forEach((control) => {
        control?.addEventListener("input", renderTasks);
        control?.addEventListener("change", renderTasks);
    });

    populateListSelects();

    // Respect ?list=<id> filter when navigating from Task Lists
    const params = new URLSearchParams(window.location.search);
    const requestedList = params.get("list");
    if (requestedList && listFilter && [...listFilter.options].some((o) => o.value === requestedList)) {
        listFilter.value = requestedList;
        if (quickListSelect) quickListSelect.value = requestedList;
    }

    window.addEventListener("studentflow:data-refresh", renderTasks);

    renderTasks();
})();
