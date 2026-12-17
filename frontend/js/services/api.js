/* ==========================================================================
   services/api.js — StudentFlow Task Manager Store (LocalStorage + API-ready)
   ========================================================================== */

(async () => {
    const user = await window.studentFlowAuth;
    if (!user) return;
    
    const KEYS = {
        user: "student-flow-user",
        lists: "student-flow-lists",
        tasks: "student-flow-tasks",
        seeded: "student-flow-seeded-v2"
    };

    const offsetDate = (daysFromToday) => {
        const date = new Date();
        date.setDate(date.getDate() + daysFromToday);
        return date.toISOString().slice(0, 10);
    };

    const DEFAULT_LISTS = [
        {
            id: "list-homework",
            tag: "HOMEWORK",
            name: "Assignments & Labs",
            description: "Weekly problem sets, worksheets, and lab write-ups.",
            color: "#6d5ce8"
        },
        {
            id: "list-exams",
            tag: "EXAM PREP",
            name: "Quizzes & Exams",
            description: "Review guides, practice tests, and flashcards.",
            color: "#0d9488"
        },
        {
            id: "list-projects",
            tag: "PROJECTS",
            name: "Group Projects",
            description: "Shared deliverables, slides, and research milestones.",
            color: "#d97706"
        },
        {
            id: "list-reading",
            tag: "STUDY",
            name: "Readings & Notes",
            description: "Chapter summaries and lecture review tasks.",
            color: "#2563eb"
        }
    ];

    const DEFAULT_TASKS = [
        {
            id: "task-1",
            title: "Finish Problem Set 4 (Algorithms)",
            listId: "list-homework",
            dueDate: offsetDate(1),
            priority: "high",
            completed: false,
            notes: "Double-check shortest-path proofs before uploading.",
            updatedAt: new Date().toISOString()
        },
        {
            id: "task-2",
            title: "Review Biology Chapter 5–6 Flashcards",
            listId: "list-exams",
            dueDate: offsetDate(3),
            priority: "medium",
            completed: false,
            notes: "Focus on cellular respiration steps for Friday's quiz.",
            updatedAt: new Date().toISOString()
        },
        {
            id: "task-3",
            title: "Outline Group Presentation Slides",
            listId: "list-projects",
            dueDate: offsetDate(5),
            priority: "medium",
            completed: false,
            notes: "Share draft outline with teammates by evening.",
            updatedAt: new Date().toISOString()
        },
        {
            id: "task-4",
            title: "Summarize Ethics Reading (Pages 42–60)",
            listId: "list-reading",
            dueDate: offsetDate(-1),
            priority: "low",
            completed: true,
            notes: "Key takeaways saved in study notebook.",
            updatedAt: new Date().toISOString()
        }
    ];

    const readJson = (key, fallback) => {
        try {
            const raw = window.localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    };

    const writeJson = (key, value) => {
        try {
            window.localStorage.setItem(key, JSON.stringify(value));
        } catch {
            // Ignore storage errors in restricted contexts.
        }
    };

    const ensureSeeded = () => {
        try {
            if (!window.localStorage.getItem(KEYS.seeded)) {
                writeJson(KEYS.lists, DEFAULT_LISTS);
                writeJson(KEYS.tasks, DEFAULT_TASKS);
                window.localStorage.setItem(KEYS.seeded, "1");
            }
        } catch {
            // Memory fallback if storage is unavailable.
        }
    };

    ensureSeeded();

    const normalizeTask = (task) => ({
        ...task,
        listId: task.listId ?? task.subjectId ?? ""
    });

    window.StudentFlowAPI = {
        getUser() {
            return readJson(KEYS.user, { name: "Student", email: "student@university.edu" });
        },

        clearUser() {
            try {
                window.localStorage.removeItem(KEYS.user);
            } catch {
                // Ignore.
            }
        },

        getLists() {
            return readJson(KEYS.lists, []);
        },

        saveList(list) {
            const lists = this.getLists();
            if (list.id) {
                const next = lists.map((item) => (item.id === list.id ? { ...item, ...list } : item));
                writeJson(KEYS.lists, next);
                return next;
            }
            const created = {
                ...list,
                id: `list-${Date.now()}`
            };
            const next = [created, ...lists];
            writeJson(KEYS.lists, next);
            return next;
        },

        deleteList(listId) {
            const lists = this.getLists().filter((item) => item.id !== listId);
            writeJson(KEYS.lists, lists);

            const tasks = this.getTasks().map((task) =>
                task.listId === listId ? { ...task, listId: "" } : task
            );
            writeJson(KEYS.tasks, tasks);
            return lists;
        },

        getTasks() {
            return readJson(KEYS.tasks, []).map(normalizeTask);
        },

        saveTask(task) {
            const tasks = this.getTasks();
            const now = new Date().toISOString();
            const normalized = normalizeTask(task);
            if (normalized.id) {
                const next = tasks.map((item) =>
                    item.id === normalized.id ? { ...item, ...normalized, updatedAt: now } : item
                );
                writeJson(KEYS.tasks, next);
                return next;
            }
            const created = {
                completed: false,
                ...normalized,
                id: `task-${Date.now()}`,
                updatedAt: now
            };
            const next = [created, ...tasks];
            writeJson(KEYS.tasks, next);
            return next;
        },

        toggleTask(taskId) {
            const now = new Date().toISOString();
            const next = this.getTasks().map((task) =>
                task.id === taskId ? { ...task, completed: !task.completed, updatedAt: now } : task
            );
            writeJson(KEYS.tasks, next);
            return next;
        },

        deleteTask(taskId) {
            const next = this.getTasks().filter((task) => task.id !== taskId);
            writeJson(KEYS.tasks, next);
            return next;
        },

        clearCompletedTasks() {
            const next = this.getTasks().filter((task) => !task.completed);
            writeJson(KEYS.tasks, next);
            return next;
        }
    };
})();
