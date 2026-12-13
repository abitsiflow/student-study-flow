/* ==========================================================================
   services/api.js — StudentFlow State Store (LocalStorage + API-ready layer)
   ========================================================================== */

(() => {
    const KEYS = {
        user: "student-flow-user",
        subjects: "student-flow-subjects",
        tasks: "student-flow-tasks",
        seeded: "student-flow-seeded"
    };

    const offsetDate = (daysFromToday) => {
        const date = new Date();
        date.setDate(date.getDate() + daysFromToday);
        return date.toISOString().slice(0, 10);
    };

    const DEFAULT_SUBJECTS = [
        {
            id: "subj-cs201",
            code: "CS 201",
            name: "Data Structures & Algorithms",
            instructor: "Prof. Elena Vance",
            color: "#6d5ce8"
        },
        {
            id: "subj-chem104",
            code: "CHEM 104",
            name: "General Chemistry Lab",
            instructor: "Dr. Marcus Lin",
            color: "#0d9488"
        },
        {
            id: "subj-eng112",
            code: "ENG 112",
            name: "Academic Writing & Rhetoric",
            instructor: "Prof. Claire Bennett",
            color: "#d97706"
        }
    ];

    const DEFAULT_TASKS = [
        {
            id: "task-1",
            title: "Algorithms Problem Set 4",
            subjectId: "subj-cs201",
            dueDate: offsetDate(2),
            priority: "high",
            completed: false,
            notes: "Complete graph traversal and shortest-path proofs.",
            updatedAt: new Date().toISOString()
        },
        {
            id: "task-2",
            title: "Lab Report: Titration Analysis",
            subjectId: "subj-chem104",
            dueDate: offsetDate(4),
            priority: "medium",
            completed: false,
            notes: "Include error propagation calculations and molarity table.",
            updatedAt: new Date().toISOString()
        },
        {
            id: "task-3",
            title: "Midterm Reading Summary",
            subjectId: "subj-eng112",
            dueDate: offsetDate(6),
            priority: "low",
            completed: false,
            notes: "Draft 500-word synthesis of chapters 3–5.",
            updatedAt: new Date().toISOString()
        },
        {
            id: "task-4",
            title: "Weekly Literature Reflection",
            subjectId: "subj-eng112",
            dueDate: offsetDate(-1),
            priority: "low",
            completed: true,
            notes: "Submitted via course portal.",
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
            // Ignore storage failures in restricted contexts.
        }
    };

    const ensureSeeded = () => {
        try {
            if (!window.localStorage.getItem(KEYS.seeded)) {
                writeJson(KEYS.subjects, DEFAULT_SUBJECTS);
                writeJson(KEYS.tasks, DEFAULT_TASKS);
                window.localStorage.setItem(KEYS.seeded, "1");
            }
        } catch {
            // Memory fallback if storage is unavailable.
        }
    };

    ensureSeeded();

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

        getSubjects() {
            return readJson(KEYS.subjects, []);
        },

        saveSubject(subject) {
            const subjects = this.getSubjects();
            if (subject.id) {
                const next = subjects.map((item) => (item.id === subject.id ? { ...item, ...subject } : item));
                writeJson(KEYS.subjects, next);
                return next;
            }
            const created = {
                ...subject,
                id: `subj-${Date.now()}`
            };
            const next = [created, ...subjects];
            writeJson(KEYS.subjects, next);
            return next;
        },

        deleteSubject(subjectId) {
            const subjects = this.getSubjects().filter((item) => item.id !== subjectId);
            writeJson(KEYS.subjects, subjects);

            // Detach deleted subject from existing tasks rather than silently destroying tasks
            const tasks = this.getTasks().map((task) =>
                task.subjectId === subjectId ? { ...task, subjectId: "" } : task
            );
            writeJson(KEYS.tasks, tasks);
            return subjects;
        },

        getTasks() {
            return readJson(KEYS.tasks, []);
        },

        saveTask(task) {
            const tasks = this.getTasks();
            const now = new Date().toISOString();
            if (task.id) {
                const next = tasks.map((item) =>
                    item.id === task.id ? { ...item, ...task, updatedAt: now } : item
                );
                writeJson(KEYS.tasks, next);
                return next;
            }
            const created = {
                completed: false,
                ...task,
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
        }
    };
})();
