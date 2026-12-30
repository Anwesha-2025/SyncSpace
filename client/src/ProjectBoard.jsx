import socket from "./socket";
import WorkspaceNotifications from "./WorkspaceNotifications";

import { useEffect, useState } from "react";
import axios from "axios";
import {
    ArrowLeft,
    Plus,
    CalendarDays,
    UserRound,
    Trash2,
    Pencil,
    X,
    LoaderCircle,
    ClipboardList,
    AlertCircle
} from "lucide-react";

import { API } from "./config";

const STATUSES = [
    { id: "todo", label: "To Do", color: "bg-slate-100" },
    { id: "in-progress", label: "In Progress", color: "bg-blue-50" },
    { id: "review", label: "Review", color: "bg-yellow-50" },
    { id: "completed", label: "Completed", color: "bg-green-50" }
];

function ProjectBoard({ project, onBack }) {
    const [tasks, setTasks] = useState([]);
    const [members, setMembers] = useState([]);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const [showModal, setShowModal] = useState(false);

    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [priority, setPriority] = useState("medium");
    const [dueDate, setDueDate] = useState("");
    const [assignee, setAssignee] = useState("");
    const [editingId, setEditingId] = useState(null);

    const token = localStorage.getItem("syncspaceToken");

    const config = {
        headers: {
            Authorization: `Bearer ${token}`
        }
    };

    const workspaceId =
        typeof project.workspace === "object"
            ? project.workspace?._id
            : project.workspace;

    const currentUser = JSON.parse(localStorage.getItem("syncspaceUser") || "{}");
    const myId = currentUser.id || currentUser._id;
    const myRole = members.find(m => m.user?._id === myId)?.role;
    const canDelete = task => myRole === "owner" || myRole === "admin" || task.createdBy?._id === myId;

    // Fetch tasks
    const fetchTasks = async () => {
        try {
            const response = await axios.get(
                `${API}/tasks/project/${project._id}`,
                config
            );

            setTasks(response.data.tasks || []);
            setError("");
        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load project tasks."
            );
        } finally {
            setLoading(false);
        }
    };

    // Fetch workspace members
    const fetchMembers = async () => {
        try {
            const response = await axios.get(
                `${API}/workspaces/${workspaceId}/members`,
                config
            );

            setMembers(response.data.members || []);
        } catch (err) {
            console.error(
                "Unable to load workspace members:",
                err.response?.data || err.message
            );
        }
    };

    useEffect(() => {
        if (!project?._id || !workspaceId) return;

        fetchTasks();
        fetchMembers();

        const refresh = () => fetchTasks();
        socket.on("task-created", refresh);
        socket.on("task-updated", refresh);
        socket.on("task-deleted", refresh);

        return () => {
            socket.off("task-created", refresh);
            socket.off("task-updated", refresh);
            socket.off("task-deleted", refresh);
        };
    }, [project?._id, workspaceId]);

    // Reset task form
    const resetForm = () => {
        setTitle("");
        setDescription("");
        setPriority("medium");
        setDueDate("");
        setAssignee("");
        setEditingId(null);
    };

    const openEdit = task => {
        setEditingId(task._id);
        setTitle(task.title);
        setDescription(task.description || "");
        setPriority(task.priority);
        setDueDate(task.dueDate ? new Date(task.dueDate).toLocaleDateString("en-CA") : "");
        setAssignee(task.assignee?._id || "");
        setError("");
        setShowModal(true);
    };

    // Create task
    const createTask = async (e) => {
        e.preventDefault();

        if (!title.trim()) {
            setError("Please enter a task title.");
            return;
        }

        try {
            setSaving(true);
            setError("");

            const payload = {
                    title: title.trim(),
                    description: description.trim(),
                    priority,
                    dueDate: dueDate || null,
                    projectId: project._id,
                    assignee: assignee || null
                };
            // A task is due at the end of the chosen day, in the user's own time zone.
            if (dueDate) payload.dueDate = new Date(`${dueDate}T23:59:59`).toISOString();

            if (editingId) await axios.put(`${API}/tasks/${editingId}`, payload, config);
            else await axios.post(`${API}/tasks`, payload, config);

            resetForm();
            setShowModal(false);

            await fetchTasks();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to save task."
            );
        } finally {
            setSaving(false);
        }
    };

    // Update task status
    const updateTaskStatus = async (taskId, status) => {
        try {
            setError("");

            await axios.put(
                `${API}/tasks/${taskId}`,
                { status },
                config
            );

            await fetchTasks();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update task."
            );
        }
    };

    // Delete task
    const deleteTask = async (taskId) => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this task?"
        );

        if (!confirmed) return;

        try {
            setError("");

            await axios.delete(
                `${API}/tasks/${taskId}`,
                config
            );

            await fetchTasks();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete task."
            );
        }
    };

    // Dynamic progress
    const completedTasks = tasks.filter(
        task => task.status === "completed"
    ).length;

    const progress = tasks.length
        ? Math.round((completedTasks / tasks.length) * 100)
        : 0;

    const getPriorityStyle = (value) => {
        const styles = {
            low: "bg-green-100 text-green-700",
            medium: "bg-blue-100 text-blue-700",
            high: "bg-orange-100 text-orange-700",
            urgent: "bg-red-100 text-red-700"
        };

        return styles[value] || styles.medium;
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <LoaderCircle className="animate-spin text-blue-600" size={32} />
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50">

            {/* Header */}
            <header className="bg-white border-b border-slate-200 px-6 py-5 flex flex-wrap items-center justify-between gap-4">

                <div className="flex items-center gap-4">
                    <button
                        onClick={onBack}
                        className="p-2 hover:bg-slate-100 rounded-lg"
                    >
                        <ArrowLeft size={22} />
                    </button>

                    <div>
                        <p className="text-xs text-blue-600 font-semibold uppercase">
                            Project
                        </p>

                        <h1 className="text-xl font-bold text-slate-800">
                            {project.name}
                        </h1>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                <WorkspaceNotifications />
                <button
                    onClick={() => {
                        setError("");
                        setShowModal(true);
                    }}
                    className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl font-medium"
                >
                    <Plus size={19} />
                    Add Task
                </button>
                </div>

            </header>

            <main className="max-w-7xl mx-auto px-5 py-10">

                {/* Project information */}
                <div className="mb-8">
                    <h2 className="text-2xl font-bold text-slate-800">
                        Project Board
                    </h2>

                    <p className="text-slate-500 mt-2">
                        {project.description || "Manage your project tasks and team progress."}
                    </p>
                </div>

                {/* Error */}
                {error && (
                    <div className="mb-6 flex items-center gap-2 bg-red-50 text-red-700 border border-red-200 rounded-xl p-4">
                        <AlertCircle size={18} />
                        <p className="text-sm">{error}</p>

                        <button
                            onClick={() => setError("")}
                            className="ml-auto"
                        >
                            <X size={18} />
                        </button>
                    </div>
                )}

                {/* Kanban columns */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">

                    {STATUSES.map(status => {
                        const columnTasks = tasks.filter(
                            task => task.status === status.id
                        );

                        return (
                            <section
                                key={status.id}
                                className={`${status.color} rounded-2xl p-4 min-h-72`}
                            >
                                <div className="flex items-center justify-between mb-5">
                                    <h3 className="font-bold text-slate-800">
                                        {status.label}
                                    </h3>

                                    <span className="bg-white rounded-full px-3 py-1 text-sm font-semibold">
                                        {columnTasks.length}
                                    </span>
                                </div>

                                <div className="space-y-3">

                                    {columnTasks.length === 0 && (
                                        <p className="text-center text-sm text-slate-400 py-12">
                                            No tasks here yet
                                        </p>
                                    )}

                                    {columnTasks.map(task => (
                                        <div
                                            key={task._id}
                                            className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm"
                                        >
                                            <div className="flex justify-between items-start gap-2">

                                                <h4 className="font-semibold text-slate-800 break-words">
                                                    {task.title}
                                                </h4>

                                                <div className="flex gap-2 shrink-0">
                                                <button onClick={() => openEdit(task)} className="text-slate-400 hover:text-blue-600" title="Edit task">
                                                    <Pencil size={16} />
                                                </button>
                                                {canDelete(task) && (
                                                <button
                                                    onClick={() => deleteTask(task._id)}
                                                    className="text-slate-400 hover:text-red-600"
                                                    title="Delete task"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                                )}
                                                </div>

                                            </div>

                                            {task.description && (
                                                <p className="text-sm text-slate-500 mt-2 break-words">
                                                    {task.description}
                                                </p>
                                            )}

                                            <div className="mt-3 flex flex-wrap gap-2">

                                                <span
                                                    className={`text-xs font-semibold px-2 py-1 rounded-full capitalize ${getPriorityStyle(task.priority)}`}
                                                >
                                                    {task.priority}
                                                </span>

                                            </div>

                                            <div className="mt-4 space-y-2">

                                                <div className="flex items-center gap-2 text-xs text-slate-500">
                                                    <UserRound size={14} />

                                                    <span>
                                                        {task.assignee?.name || "Unassigned"}
                                                    </span>
                                                </div>

                                                {task.dueDate && (
                                                    <div className="flex items-center gap-2 text-xs text-slate-500">
                                                        <CalendarDays size={14} />

                                                        <span>
                                                            {new Date(task.dueDate).toLocaleDateString()}
                                                        </span>
                                                    </div>
                                                )}

                                            </div>

                                            {/* Change status */}
                                            <select
                                                value={task.status}
                                                onChange={(e) =>
                                                    updateTaskStatus(
                                                        task._id,
                                                        e.target.value
                                                    )
                                                }
                                                className="w-full mt-4 border border-slate-200 rounded-lg p-2 text-xs bg-slate-50"
                                            >
                                                {STATUSES.map(item => (
                                                    <option
                                                        key={item.id}
                                                        value={item.id}
                                                    >
                                                        Move to {item.label}
                                                    </option>
                                                ))}
                                            </select>

                                        </div>
                                    ))}

                                </div>
                            </section>
                        );
                    })}

                </div>

                {/* Progress */}
                <section className="mt-9 bg-white border border-slate-200 rounded-2xl p-6">

                    <div className="flex items-center gap-3 mb-5">
                        <ClipboardList className="text-blue-600" size={24} />

                        <div>
                            <h3 className="font-bold text-slate-800">
                                Project progress
                            </h3>

                            <p className="text-xs text-slate-500">
                                Calculated from your actual tasks
                            </p>
                        </div>
                    </div>

                    <div className="flex justify-between text-sm mb-3">
                        <span>
                            {completedTasks} of {tasks.length} completed
                        </span>

                        <strong>{progress}%</strong>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                            className="h-full bg-green-500 rounded-full transition-all"
                            style={{ width: `${progress}%` }}
                        />
                    </div>

                </section>

            </main>

            {/* Create task modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">

                    <div className="bg-white w-full max-w-lg rounded-2xl shadow-xl p-6 max-h-[90vh] overflow-y-auto">

                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-xl font-bold text-slate-800">
                                {editingId ? "Edit Task" : "Create New Task"}
                            </h3>

                            <button
                                onClick={() => {
                                    setShowModal(false);
                                    resetForm();
                                    setError("");
                                }}
                                className="text-slate-400 hover:text-slate-700"
                            >
                                <X size={22} />
                            </button>
                        </div>

                        <form onSubmit={createTask} className="space-y-4">

                            {/* Title */}
                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Task Title *
                                </label>

                                <input
                                    value={title}
                                    onChange={e => setTitle(e.target.value)}
                                    placeholder="Enter task title"
                                    required
                                    maxLength={150}
                                    className="w-full border border-slate-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            {/* Description */}
                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Description
                                </label>

                                <textarea
                                    value={description}
                                    onChange={e => setDescription(e.target.value)}
                                    placeholder="Describe the task..."
                                    rows={3}
                                    className="w-full border border-slate-200 rounded-xl p-3 outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            {/* Priority */}
                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Priority
                                </label>

                                <select
                                    value={priority}
                                    onChange={e => setPriority(e.target.value)}
                                    className="w-full border border-slate-200 rounded-xl p-3 bg-white"
                                >
                                    <option value="low">Low</option>
                                    <option value="medium">Medium</option>
                                    <option value="high">High</option>
                                    <option value="urgent">Urgent</option>
                                </select>
                            </div>

                            {/* Due date */}
                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Due Date
                                </label>

                                <input
                                    type="date"
                                    value={dueDate}
                                    onChange={e => setDueDate(e.target.value)}
                                    className="w-full border border-slate-200 rounded-xl p-3"
                                />
                            </div>

                            {/* Assignee */}
                            <div>
                                <label className="block text-sm font-semibold mb-2">
                                    Assign To
                                </label>

                                <select
                                    value={assignee}
                                    onChange={e => setAssignee(e.target.value)}
                                    className="w-full border border-slate-200 rounded-xl p-3 bg-white"
                                >
                                    <option value="">
                                        Unassigned
                                    </option>

                                    {members.map(member => (
                                        <option
                                            key={member.user._id}
                                            value={member.user._id}
                                        >
                                            {member.user.name} ({member.role})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Actions */}
                            <div className="flex gap-3 pt-3">

                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowModal(false);
                                        resetForm();
                                        setError("");
                                    }}
                                    className="flex-1 border border-slate-200 rounded-xl py-3 font-semibold"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl py-3 font-semibold flex justify-center items-center gap-2"
                                >
                                    {saving ? (
                                        <>
                                            <LoaderCircle size={18} className="animate-spin" />
                                            Saving...
                                        </>
                                    ) : (
                                        <>
                                            <Plus size={18} />
                                            {editingId ? "Save changes" : "Create Task"}
                                        </>
                                    )}
                                </button>

                            </div>

                        </form>

                    </div>
                </div>
            )}

        </div>
    );
}

export default ProjectBoard;
