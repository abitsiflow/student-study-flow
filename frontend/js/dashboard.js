/* ==========================================================================
   dashboard.js — Dashboard KPIs, Upcoming Deadlines, & Subject Progress
   ========================================================================== */

(() => {
    const api = window.StudentFlowAPI;
    const ui = window.StudentFlowUI;
    if (!api || !ui) return;

    const kpiSubjects = document.querySelector("[data-kpi-subjects]");
    const kpiPending = document.querySelector("[data-kpi-pending]");
    const kpiDueSoon = document.querySelector("[data-kpi-due-soon]");
    const kpiCompleted = document.querySelector("[data-kpi-completed]");
    const upcomingList = document.querySelector("[data-upcoming-list]");
    const subjectProgressList = document.querySelector("[data-subject-progress]");
    const activityList = document.querySelector("[data-activity-list]");

    const quickTaskModal = document.getElementById("quick-task-modal");
    const quickTaskForm = document.getElementById("quick-task-form");
    const quickSubjectSelect = document.getElementById("quick-task-subject");

    const renderDashboard = () => {
        const subjects = api.getSubjects();
        const tasks = api.getTasks();
        const subjectMap = new Map(subjects.map((s) => [s.id, s]));

        const pendingTasks = tasks.filter((t) => !t.completed);
        const completedTasks = tasks.filter((t) => t.completed);

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const nextWeek = new Date(today);
        nextWeek.setDate(today.getDate() + 7);

        const dueThisWeek = pendingTasks.filter((t) => {
            if (!t.dueDate) return false;
            const due = new Date(`${t.dueDate}T00:00:00`);
            return due <= nextWeek;
        });

        if (kpiSubjects) kpiSubjects.textContent = String(subjects.length);
        if (kpiPending) kpiPending.textContent = String(pendingTasks.length);
        if (kpiDueSoon) kpiDueSoon.textContent = String(dueThisWeek.length);
        if (kpiCompleted) kpiCompleted.textContent = String(completedTasks.length);

        // Render Upcoming Deadlines
        if (upcomingList) {
            const sortedPending = [...pendingTasks]
                .sort((a, b) => (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31"))
                .slice(0, 5);

            if (!sortedPending.length) {
                upcomingList.innerHTML = `
                    <div class="empty-state">
                        <h3>You're all caught up</h3>
                        <p>No pending tasks right now. Add an upcoming assignment to keep your week structured.</p>
                        <a class="btn btn--secondary btn--sm" href="tasks.html">Open Tasks</a>
                    </div>
                `;
            } else {
                upcomingList.innerHTML = `<ul class="task-list">${sortedPending
                    .map((task) => {
                        const subj = subjectMap.get(task.subjectId);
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
                                        ${subj ? `<span class="badge badge--primary">${ui.escapeHtml(subj.code)}</span>` : ""}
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

        // Render Subject Progress
        if (subjectProgressList) {
            if (!subjects.length) {
                subjectProgressList.innerHTML = `<p class="page-header__subtitle">No subjects added yet. <a class="panel__link" href="subjects.html">Add a subject</a>.</p>`;
            } else {
                subjectProgressList.innerHTML = `<div class="subject-mini-list">${subjects
                    .map((subj) => {
                        const subjTasks = tasks.filter((t) => t.subjectId === subj.id);
                        const done = subjTasks.filter((t) => t.completed).length;
                        const pct = subjTasks.length ? Math.round((done / subjTasks.length) * 100) : 0;
                        return `
                            <div class="subject-mini-item">
                                <div class="subject-mini-item__head">
                                    <span class="subject-mini-item__title">
                                        <span class="subject-dot" style="background:${ui.escapeHtml(subj.color || "#6d5ce8")}"></span>
                                        ${ui.escapeHtml(subj.code)} — ${ui.escapeHtml(subj.name)}
                                    </span>
                                    <span class="subject-mini-item__count">${done}/${subjTasks.length}</span>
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

        // Render Recent Activity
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

    upcomingList?.addEventListener("change", (event) => {
        const input = event.target.closest("[data-toggle-task]");
        if (!input) return;
        api.toggleTask(input.getAttribute("data-toggle-task"));
        renderDashboard();
    });

    // Quick Add Task Modal
    document.querySelectorAll("[data-open-quick-task]").forEach((btn) => {
        btn.addEventListener("click", () => {
            if (!quickTaskModal || !quickSubjectSelect) return;
            const subjects = api.getSubjects();
            quickSubjectSelect.innerHTML =
                `<option value="">General (no subject)</option>` +
                subjects
                    .map((s) => `<option value="${ui.escapeHtml(s.id)}">${ui.escapeHtml(s.code)} — ${ui.escapeHtml(s.name)}</option>`)
                    .join("");
            quickTaskForm?.reset();
            quickTaskModal.showModal();
        });
    });

    quickTaskModal?.querySelectorAll("[data-close-modal]").forEach((btn) => {
        btn.addEventListener("click", () => quickTaskModal.close());
    });

    quickTaskForm?.addEventListener("submit", (event) => {
        event.preventDefault();
        const data = new FormData(quickTaskForm);
        const title = String(data.get("title") || "").trim();
        if (!title) return;

        api.saveTask({
            title,
            subjectId: String(data.get("subjectId") || ""),
            dueDate: String(data.get("dueDate") || ""),
            priority: String(data.get("priority") || "medium"),
            notes: String(data.get("notes") || "").trim()
        });
        quickTaskModal.close();
        renderDashboard();
    });

    renderDashboard();
})();
