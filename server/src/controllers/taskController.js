
import mongoose from "mongoose";

import Task from "../models/Task.js";
import Project from "../models/Project.js";
import Workspace from "../models/Workspace.js";
import Activity from "../models/Activity.js";
import { notifyUser } from "../utils/notifyUser.js";

// ==========================================
// CREATE TASK
// ==========================================
export const createTask = async (req, res) => {
    try {
        const {
            title,
            description,
            status,
            priority,
            projectId,
            assignee,
            dueDate
        } = req.body;

        // Validate required fields
        if (!title || !title.trim() || !projectId) {
            return res.status(400).json({
                success: false,
                message: "Task title and project ID are required"
            });
        }

        if (title.trim().length < 2) {
            return res.status(400).json({
                success: false,
                message: "Task title must contain at least 2 characters"
            });
        }

        // Validate project ID
        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID"
            });
        }

        // Find project
        const project = await Project.findById(projectId);

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found"
            });
        }

        // Verify workspace membership
        const workspace = await Workspace.findOne({
            _id: project.workspace,
            "members.user": req.user._id
        });

        if (!workspace) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this workspace"
            });
        }

        // Validate assignee
        let assignedUser = null;

        if (assignee) {
            if (!mongoose.Types.ObjectId.isValid(assignee)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid assignee ID"
                });
            }

            const isMember = workspace.members.some(
                member =>
                    member.user.toString() === assignee.toString()
            );

            if (!isMember) {
                return res.status(400).json({
                    success: false,
                    message: "Assignee must be a member of this workspace"
                });
            }

            assignedUser = assignee;
        }

        // Validate due date
        let parsedDueDate = null;

        if (dueDate) {
            parsedDueDate = new Date(dueDate);

            if (Number.isNaN(parsedDueDate.getTime())) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid due date"
                });
            }
        }

        // Create task
        const task = await Task.create({
            title: title.trim(),
            description: description?.trim() || "",
            status: status || "todo",
            priority: priority || "medium",
            project: project._id,
            workspace: workspace._id,
            assignee: assignedUser,
            createdBy: req.user._id,
            dueDate: parsedDueDate
        });

        await Activity.create({ workspace: workspace._id, user: req.user._id, action: "task-created", description: `Created task: ${task.title}`, targetId: task._id });

        // Notify the assignee and broadcast workspace changes.
        const io = req.app.get("io");
        if (assignedUser && String(assignedUser) !== String(req.user._id)) {
            await notifyUser({ io, recipient: assignedUser, workspace: workspace._id, actor: req.user._id, type: "task-assigned", message: `You were assigned a task: ${task.title}`, targetId: task._id });
        }
        io?.to(`workspace:${workspace._id}`).emit("activity-updated");

        if (io) {
            io.to(`workspace:${workspace._id}`).emit(
                "task-created",
                task
            );
        }

        return res.status(201).json({
            success: true,
            message: "Task created successfully!",
            task
        });

    } catch (error) {
        console.error("Task creation error:", error.message);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to create task"
        });
    }
};


// ==========================================
// GET ALL TASKS OF A PROJECT
// ==========================================
export const getProjectTasks = async (req, res) => {
    try {
        const { projectId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid project ID"
            });
        }

        const project = await Project.findById(projectId);

        if (!project) {
            return res.status(404).json({
                success: false,
                message: "Project not found"
            });
        }

        // Verify workspace membership
        const workspace = await Workspace.findOne({
            _id: project.workspace,
            "members.user": req.user._id
        });

        if (!workspace) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this workspace"
            });
        }

        const tasks = await Task.find({
            project: project._id
        })
            .populate("assignee", "name email")
            .populate("createdBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: tasks.length,
            tasks
        });

    } catch (error) {
        console.error("Fetch tasks error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch tasks"
        });
    }
};


// ==========================================
// UPDATE TASK
// ==========================================
export const updateTask = async (req, res) => {
    try {
        const { taskId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(taskId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID"
            });
        }

        const task = await Task.findById(taskId);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found"
            });
        }

        // Verify workspace membership
        const workspace = await Workspace.findOne({
            _id: task.workspace,
            "members.user": req.user._id
        });

        if (!workspace) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this workspace"
            });
        }

        const {
            title,
            description,
            status,
            priority,
            dueDate,
            assignee
        } = req.body;

        const previousAssignee = task.assignee ? String(task.assignee) : null;

        // Update title
        if (title !== undefined) {
            if (typeof title !== "string" || title.trim().length < 2) {
                return res.status(400).json({
                    success: false,
                    message: "Task title must contain at least 2 characters"
                });
            }

            task.title = title.trim();
        }

        // Update description
        if (description !== undefined) {
            if (typeof description !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Invalid task description"
                });
            }

            task.description = description.trim();
        }

        // Update status
        if (status !== undefined) {
            const allowedStatuses = [
                "todo",
                "in-progress",
                "review",
                "completed"
            ];

            if (!allowedStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid task status"
                });
            }

            task.status = status;
        }

        // Update priority
        if (priority !== undefined) {
            const allowedPriorities = [
                "low",
                "medium",
                "high",
                "urgent"
            ];

            if (!allowedPriorities.includes(priority)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid task priority"
                });
            }

            task.priority = priority;
        }

        // Update due date
        if (dueDate !== undefined) {
            if (dueDate === null || dueDate === "") {
                task.dueDate = null;
            } else {
                const parsedDueDate = new Date(dueDate);

                if (Number.isNaN(parsedDueDate.getTime())) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid due date"
                    });
                }

                task.dueDate = parsedDueDate;
            }
        }

        // Update assignee
        if (assignee !== undefined) {
            if (assignee === null || assignee === "") {
                task.assignee = null;
            } else {
                if (!mongoose.Types.ObjectId.isValid(assignee)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid assignee ID"
                    });
                }

                const isMember = workspace.members.some(
                    member =>
                        member.user.toString() === assignee.toString()
                );

                if (!isMember) {
                    return res.status(400).json({
                        success: false,
                        message: "Assignee must be a member of this workspace"
                    });
                }

                task.assignee = assignee;
            }
        }

        await task.save();
        await Activity.create({ workspace: task.workspace, user: req.user._id, action: "task-updated", description: `Updated task: ${task.title}`, targetId: task._id });

        // Notify a newly assigned teammate and refresh workspace activity.
        const io = req.app.get("io");
        const currentAssignee = task.assignee ? String(task.assignee) : null;
        if (currentAssignee && currentAssignee !== String(req.user._id)) {
            if (currentAssignee !== previousAssignee) {
                await notifyUser({ io, recipient: currentAssignee, workspace: task.workspace, actor: req.user._id, type: "task-assigned", message: `You were assigned a task: ${task.title}`, targetId: task._id });
            } else {
                await notifyUser({ io, recipient: currentAssignee, workspace: task.workspace, actor: req.user._id, type: "task-updated", message: `A task assigned to you was updated: ${task.title}`, targetId: task._id });
            }
        }
        io?.to(`workspace:${task.workspace}`).emit("activity-updated");

        if (io) {
            io.to(`workspace:${task.workspace}`).emit(
                "task-updated",
                task
            );
        }

        const updatedTask = await Task.findById(task._id)
            .populate("assignee", "name email")
            .populate("createdBy", "name email");

        return res.status(200).json({
            success: true,
            message: "Task updated successfully!",
            task: updatedTask
        });

    } catch (error) {
        console.error("Task update error:", error.message);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to update task"
        });
    }
};


// ==========================================
// DELETE TASK
// ==========================================
export const deleteTask = async (req, res) => {
    try {
        const { taskId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(taskId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid task ID"
            });
        }

        const task = await Task.findById(taskId);

        if (!task) {
            return res.status(404).json({
                success: false,
                message: "Task not found"
            });
        }

        // Verify workspace membership
        const workspace = await Workspace.findOne({
            _id: task.workspace,
            "members.user": req.user._id
        });

        if (!workspace) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this workspace"
            });
        }

        const me = String(req.user._id);
        const canDelete = String(workspace.owner) === me || String(task.createdBy) === me ||
            workspace.members.some(m => String(m.user) === me && m.role === "admin");
        if (!canDelete) {
            return res.status(403).json({ success: false, message: "Only the task creator, an admin or the owner can delete this task" });
        }

        const taskIdToDelete = task._id;
        const workspaceId = task.workspace;

        await Activity.create({ workspace: workspaceId, user: req.user._id, action: "task-deleted", description: `Deleted task: ${task.title}`, targetId: taskIdToDelete });
        await task.deleteOne();

        // Emit real-time event
        const io = req.app.get("io");
        io?.to(`workspace:${workspaceId}`).emit("activity-updated");

        if (io) {
            io.to(`workspace:${workspaceId}`).emit(
                "task-deleted",
                {
                    taskId: taskIdToDelete,
                    workspaceId
                }
            );
        }

        return res.status(200).json({
            success: true,
            message: "Task deleted successfully!"
        });

    } catch (error) {
        console.error("Task deletion error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to delete task"
        });
    }
};
