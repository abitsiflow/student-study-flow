/* ==========================================================================
   dashboard.js — Dashboard KPIs, Upcoming Tasks, & List Breakdown
   ========================================================================== */

(async () => {
    const user = await window.studentFlowAuth;
    if (!user) return;
    
    const api = window.StudentFlowAPI;
    const ui = window.StudentFlowUI;
    if (!api || !ui) return;

    const kpiLists = document.querySelector("[data-kpi-lists]");
    const kpiPending = document.querySelector("[data-kpi-pending]");
    const kpiDueSoon = document.querySelector("[data-kpi-due-soon]");
    const kpiCompleted = document.querySelector("[data-kpi-completed]");
    const kpiRate = document.querySelector("[data-kpi-rate]");
    const upcomingList = document.querySelector("[data-upcoming-list]");
    const listProgressEl = document.querySelector("[data-list-progress]");
    const activityList = document.querySelector("[data-activity-list]");

    const quickTaskModal = document.getElementById("quick-task-modal");
    const quickTaskForm = document.getElementById("quick-task-form");
    const quickListSelect = document.getElementById("quick-task-list");

    try {
        await api.initialize();
    } catch (error) {
        ui.showDataError(
            document.querySelector("[data-upcoming-list]") || document.querySelector("[data-list-progress]"),
            error
        );
        return;
    }

    const renderDashboard = () => {
        const lists = api.getLists();
        const tasks = api.getTasks();
        const listMap = new Map(lists.map((l) => [l.id, l]));

        const pendingTasks = tasks.filter((t) => !t.completed);
        const completedTasks = tasks.filter((t) => t.completed);
        const completionPct = tasks.length ? Math.round((completedTasks.length / tasks.length) * 100) : 0;

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const nextWeek = new Date(today);
        nextWeek.setDate(today.getDate() + 7);

        const dueThisWeek = pendingTasks.filter((t) => {
            if (!t.dueDate) return false;
            const due = new Date(`${t.dueDate}T00:00:00`);
            return due <= nextWeek;
        });

        if (kpiLists) kpiLists.textContent = String(lists.length);
        if (kpiPending) kpiPending.textContent = String(pendingTasks.length);
        if (kpiDueSoon) kpiDueSoon.textContent = String(dueThisWeek.length);
        if (kpiCompleted) kpiCompleted.textContent = String(completedTasks.length);
        if (kpiRate) kpiRate.textContent = `${completionPct}% completion rate`;

        if (upcomingList) {
            const sortedPending = [...pendingTasks]
                .sort((a, b) => (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31"))
                .slice(0, 5);

            if (!sortedPending.length) {
                upcomingList.innerHTML = `
                    <div class="empty-state">
                        <h3>You're all caught up</h3>
                        <p>No pending tasks right now. Add a new task to plan what's next.</p>
                        <a class="btn btn--secondary btn--sm" href="tasks.html">Open My Tasks</a>
                    </div>
                `;
            } else {
                upcomingList.innerHTML = `<ul class="task-list">${sortedPending
                    .map((task) => {
                        const list = listMap.get(task.listId);
                        const dueMeta = ui.formatDueMeta(task.dueDate, task.completed);
                        const prio = ui.priorityBadge(task.priority);
                        return `
                            <li class="task-row">
                                <label class="task-check" aria-label="Mark ${ui.escapeHtml(task.title)} as completed">
                                    <input type="checkbox" data-toggle-task="${ui.escapeHtml(task.id)}">
                                </label>
                                <div class="task-row__content">
                                    <span class="task-row__title">${ui.escapeHtml(task.title)}</span>
                                    <div class="task-row__meta">
                                        ${list ? `<span class="badge badge--primary">${ui.escapeHtml(list.tag || list.name)}</span>` : ""}
                                        <span class="${dueMeta.badgeClass}">${ui.escapeHtml(dueMeta.label)}</span>
                                        <span class="${prio.cls}">${ui.escapeHtml(prio.label)}</span>
                                    </div>
                                </div>
                            </li>
                        `;
                    })
                    .join("")}</ul>`;
            }
        }

        if (listProgressEl) {
            if (!lists.length) {
                listProgressEl.innerHTML = `<p class="page-header__subtitle">No task lists yet. <a class="panel__link" href="subjects.html">Create a list</a>.</p>`;
            } else {
                listProgressEl.innerHTML = `<div class="subject-mini-list">${lists
                    .map((list) => {
                        const listTasks = tasks.filter((t) => t.listId === list.id);
                        const done = listTasks.filter((t) => t.completed).length;
                        const pct = listTasks.length ? Math.round((done / listTasks.length) * 100) : 0;
                        return `
                            <div class="subject-mini-item">
                                <div class="subject-mini-item__head">
                                    <a class="subject-mini-item__title panel__link" href="tasks.html?list=${encodeURIComponent(list.id)}">
                                        <span class="subject-dot" style="background:${ui.escapeHtml(list.color || "#6d5ce8")}"></span>
                                        ${ui.escapeHtml(list.name)}
                                    </a>
                                    <span class="subject-mini-item__count">${done}/${listTasks.length}</span>
                                </div>
                                <div class="progress-track" aria-hidden="true">
                                    <div class="progress-fill" style="width:${pct}%"></div>
                                </div>
                            </div>
                        `;
                    })
                    .join("")}</div>`;
            }
        }

        if (activityList) {
            const recent = [...tasks]
                .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""))
                .slice(0, 4);

            if (!recent.length) {
                activityList.innerHTML = `<p class="page-header__subtitle">Activity will appear here as you create and complete tasks.</p>`;
            } else {
                activityList.innerHTML = `<ul class="activity-list">${recent
                    .map((task) => {
                        const verb = task.completed ? "Completed" : "Updated";
                        return `
                            <li class="activity-item">
                                <span class="activity-item__dot" aria-hidden="true"></span>
                                <span class="activity-item__text">${verb} <strong>${ui.escapeHtml(task.title)}</strong></span>
                            </li>
                        `;
                    })
                    .join("")}</ul>`;
            }
        }

        ui.refreshNavCounts();
    };

    upcomingList?.addEventListener("change", async (event) => {
        const input = event.target.closest("[data-toggle-task]");
        if (!input) return;
        try {
            await api.toggleTask(input.getAttribute("data-toggle-task"));
            renderDashboard();
        } catch (error) {
            ui.showDataError(upcomingList, error);
        }
    });

    document.querySelectorAll("[data-open-quick-task]").forEach((btn) => {
        btn.addEventListener("click", () => {
            if (!quickTaskModal || !quickListSelect) return;
            const lists = api.getLists();
            quickListSelect.innerHTML =
                `<option value="">Inbox (no list)</option>` +
                lists
                    .map((l) => `<option value="${ui.escapeHtml(l.id)}">${ui.escapeHtml(l.name)}</option>`)
                    .join("");
            quickTaskForm?.reset();
            quickTaskModal.showModal();
        });
    });

    quickTaskModal?.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => quickTaskModal.close());
    });

    quickTaskForm?.addEventListener("submit", async (event) => {
        event.preventDefault();
        const data = new FormData(quickTaskForm);
        const title = String(data.get("title") || "").trim();
        if (!title) return;

        try {
            await api.saveTask({
                title,
                listId: String(data.get("listId") || ""),
                dueDate: String(data.get("dueDate") || ""),
                priority: String(data.get("priority") || "medium"),
                notes: String(data.get("notes") || "").trim()
            });
            quickTaskModal.close();
            renderDashboard();
        } catch (error) {
            ui.showDataError(upcomingList, error);
        }
    });

    window.addEventListener("studentflow:data-refresh", renderDashboard);

    renderDashboard();
})();
