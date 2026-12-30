
import mongoose from "mongoose";
import Workspace from "../models/Workspace.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";

export const getWorkspaceAnalytics = async (req, res) => {
    try {
        const { workspaceId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
            return res.status(400).json({
                message: "Invalid workspace ID"
            });
        }

        const workspace = await Workspace.findById(workspaceId);

        if (!workspace) {
            return res.status(404).json({
                message: "Workspace not found"
            });
        }

        const isOwner =
            workspace.owner.toString() === req.user._id.toString();

        const isMember = workspace.members.some(
            member =>
                member.user.toString() === req.user._id.toString()
        );

        if (!isOwner && !isMember) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        const projects = await Project.find({
            workspace: workspaceId
        }).select("_id");

        const tasks = await Task.find({
            workspace: workspaceId
        });

        const totalTasks = tasks.length;

        const completedTasks = tasks.filter(
            task => task.status === "completed"
        ).length;

        const overdueTasks = tasks.filter(
            task =>
                task.dueDate &&
                new Date(task.dueDate) < new Date() &&
                task.status !== "completed"
        ).length;

        const statusCounts = {
            todo: 0,
            "in-progress": 0,
            review: 0,
            completed: 0
        };

        tasks.forEach(task => {
            if (statusCounts[task.status] !== undefined) {
                statusCounts[task.status]++;
            }
        });

        return res.status(200).json({
            analytics: {
                totalProjects: projects.length,
                totalMembers: workspace.members.length,
                totalTasks,
                completedTasks,
                pendingTasks: totalTasks - completedTasks,
                overdueTasks,
                completionPercentage: totalTasks
                    ? Math.round(
                        (completedTasks / totalTasks) * 100
                    )
                    : 0,
                statusCounts
            }
        });

    } catch (error) {
        console.error("Analytics error:", error);

        return res.status(500).json({
            message: "Failed to fetch analytics"
        });
    }
};
