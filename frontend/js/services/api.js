/* ==========================================================================
   services/api.js — Authenticated Supabase data access
   ========================================================================== */

(async () => {
    const initialUser = await window.studentFlowAuth;
    if (!initialUser) return;

    const LIST_COLUMNS = "id, tag, name, description, color, created_at, updated_at";
    const TASK_COLUMNS = "id, subject_id, title, due_date, priority, completed, notes, created_at, updated_at";

    let lists = [];
    let tasks = [];
    let loadedUserId = null;
    let initializationPromise = null;
    let initializingUserId = null;

    const requireCurrentUser = async () => {
        const { data, error } = await window.sb.auth.getUser();
        if (error || !data?.user) {
            const authError = new Error("Your authentication session is no longer valid.");
            authError.name = "AuthSessionError";
            throw authError;
        }
        return data.user;
    };

    const mapList = (row) => ({
        id: row.id,
        tag: row.tag,
        name: row.name,
        description: row.description || "",
        color: row.color || "#6d5ce8"
    });

    const mapTask = (row) => ({
        id: row.id,
        title: row.title,
        listId: row.subject_id || "",
        dueDate: row.due_date || "",
        priority: row.priority || "medium",
        completed: Boolean(row.completed),
        notes: row.notes || "",
        updatedAt: row.updated_at || row.created_at || ""
    });

    const replaceById = (items, item) => {
        const index = items.findIndex((existing) => existing.id === item.id);
        if (index === -1) return [item, ...items];
        return items.map((existing) => (existing.id === item.id ? item : existing));
    };

    const initialize = async () => {
        const user = await requireCurrentUser();
        if (loadedUserId === user.id) return;

        if (initializationPromise) {
            await initializationPromise.catch(() => {});
            if (loadedUserId === user.id) return;
        }

        initializingUserId = user.id;
        lists = [];
        tasks = [];
        loadedUserId = null;

        initializationPromise = (async () => {
            const [listResult, taskResult] = await Promise.all([
                window.sb
                    .from("subjects")
                    .select(LIST_COLUMNS)
                    .eq("user_id", user.id)
                    .order("created_at", { ascending: true }),
                window.sb
                    .from("tasks")
                    .select(TASK_COLUMNS)
                    .eq("user_id", user.id)
                    .order("created_at", { ascending: false })
            ]);

            if (listResult.error) throw listResult.error;
            if (taskResult.error) throw taskResult.error;

            lists = (listResult.data || []).map(mapList);
            tasks = (taskResult.data || []).map(mapTask);
            loadedUserId = user.id;
        })();

        try {
            await initializationPromise;
        } finally {
            if (initializingUserId === user.id) {
                initializationPromise = null;
                initializingUserId = null;
            }
        }
    };

    const ensureInitialized = async () => {
        await initialize();
        const user = await requireCurrentUser();
        if (loadedUserId !== user.id) {
            await initialize();
        }
        return user;
    };

    window.StudentFlowAPI = {
        initialize,

        async getUser() {
            const { data: authData, error: authError } = await window.sb.auth.getUser();
            const user = authData?.user;
            if (authError || !user) {
                const error = new Error("Your authentication session is no longer valid.");
                error.name = "AuthSessionError";
                throw error;
            }

            const readProfile = () => window.sb
                .from("profiles")
                .select("id, full_name")
                .eq("id", user.id)
                .maybeSingle();

            let { data: profile, error: profileError } = await readProfile();
            if (profileError) throw profileError;

            const metadata = user.user_metadata || {};
            const fullName = [metadata.full_name, metadata.name]
                .find((value) => typeof value === "string" && value.trim())
                ?.trim();

            if (!profile && fullName) {
                const { error: insertError } = await window.sb.from("profiles").insert({
                    id: user.id,
                    full_name: fullName,
                    email_address: user.email
                });

                const { data: savedProfile, error: rereadError } = await readProfile();
                if (rereadError) throw rereadError;
                if (!savedProfile && insertError) throw insertError;
                profile = savedProfile;
            } else if (profile && !String(profile.full_name || "").trim() && fullName) {
                const { error: updateError } = await window.sb
                    .from("profiles")
                    .update({ full_name: fullName })
                    .eq("id", user.id);
                if (updateError) throw updateError;

                const { data: updatedProfile, error: rereadError } = await readProfile();
                if (rereadError) throw rereadError;
                profile = updatedProfile;
            }

            const name = typeof profile?.full_name === "string" ? profile.full_name.trim() : "";
            return {
                id: user.id,
                status: !profile ? "missing" : name ? "ready" : "missing-name",
                name: !profile ? "Profile not found" : name || "Name not set",
                email: user.email || "Email unavailable"
            };
        },

        clearUser() {
            lists = [];
            tasks = [];
            loadedUserId = null;
            initializationPromise = null;
            initializingUserId = null;
        },

        getLists() {
            return lists.map((list) => ({ ...list }));
        },

        async saveList(list) {
            const user = await ensureInitialized();
            const payload = {
                tag: String(list.tag || "").trim(),
                name: String(list.name || "").trim(),
                description: String(list.description || "").trim() || null,
                color: list.color || "#6d5ce8"
            };
            const result = list.id
                ? await window.sb
                    .from("subjects")
                    .update({ ...payload, updated_at: new Date().toISOString() })
                    .eq("id", list.id)
                    .eq("user_id", user.id)
                    .select(LIST_COLUMNS)
                    .single()
                : await window.sb
                    .from("subjects")
                    .insert({ ...payload, user_id: user.id })
                    .select(LIST_COLUMNS)
                    .single();

            if (result.error) throw result.error;
            lists = replaceById(lists, mapList(result.data));
            return this.getLists();
        },

        async deleteList(listId) {
            const user = await ensureInitialized();
            const { error: unlinkError } = await window.sb
                .from("tasks")
                .update({ subject_id: null })
                .eq("subject_id", listId)
                .eq("user_id", user.id);
            if (unlinkError) throw unlinkError;

            tasks = tasks.map((task) => task.listId === listId ? { ...task, listId: "" } : task);

            const { error: deleteError } = await window.sb
                .from("subjects")
                .delete()
                .eq("id", listId)
                .eq("user_id", user.id);
            if (deleteError) throw deleteError;

            lists = lists.filter((list) => list.id !== listId);
            return this.getLists();
        },

        getTasks() {
            return tasks.map((task) => ({ ...task }));
        },

        async saveTask(task) {
            const user = await ensureInitialized();
            const normalized = {
                title: String(task.title || "").trim(),
                subject_id: task.listId || null,
                due_date: task.dueDate || null,
                priority: task.priority || "medium",
                completed: Boolean(task.completed),
                notes: String(task.notes || "").trim() || null
            };
            const result = task.id
                ? await window.sb
                    .from("tasks")
                    .update({ ...normalized, updated_at: new Date().toISOString() })
                    .eq("id", task.id)
                    .eq("user_id", user.id)
                    .select(TASK_COLUMNS)
                    .single()
                : await window.sb
                    .from("tasks")
                    .insert({ ...normalized, user_id: user.id })
                    .select(TASK_COLUMNS)
                    .single();

            if (result.error) throw result.error;
            tasks = replaceById(tasks, mapTask(result.data));
            return this.getTasks();
        },

        async toggleTask(taskId) {
            const user = await ensureInitialized();
            const task = tasks.find((item) => item.id === taskId);
            if (!task) return this.getTasks();

            const { data, error } = await window.sb
                .from("tasks")
                .update({ completed: !task.completed, updated_at: new Date().toISOString() })
                .eq("id", taskId)
                .eq("user_id", user.id)
                .select(TASK_COLUMNS)
                .single();
            if (error) throw error;

            tasks = replaceById(tasks, mapTask(data));
            return this.getTasks();
        },

        async deleteTask(taskId) {
            const user = await ensureInitialized();
            const { error } = await window.sb
                .from("tasks")
                .delete()
                .eq("id", taskId)
                .eq("user_id", user.id);
            if (error) throw error;

            tasks = tasks.filter((task) => task.id !== taskId);
            return this.getTasks();
        },

        async clearCompletedTasks() {
            const user = await ensureInitialized();
            const { error } = await window.sb
                .from("tasks")
                .delete()
                .eq("completed", true)
                .eq("user_id", user.id);
            if (error) throw error;

            tasks = tasks.filter((task) => !task.completed);
            return this.getTasks();
        }
    };
})();
