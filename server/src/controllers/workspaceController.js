import Task from "../models/Task.js";

import Workspace from "../models/Workspace.js";
import User from "../models/User.js";
import mongoose from "mongoose";
import Activity from "../models/Activity.js";
import { notifyUser } from "../utils/notifyUser.js";

// 1. Create a workspace
export const createWorkspace = async (req, res) => {
    try {
        const { name, description } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Workspace name is required"
            });
        }

        if (name.trim().length < 2) {
            return res.status(400).json({
                success: false,
                message: "Workspace name must contain at least 2 characters"
            });
        }

        const workspace = await Workspace.create({
            name: name.trim(),
            description: description?.trim() || "",
            owner: req.user._id,
            members: [{
                user: req.user._id,
                role: "admin"
            }]
        });

        await Activity.create({ workspace: workspace._id, user: req.user._id, action: "workspace-created", description: `Created workspace: ${workspace.name}` });

        return res.status(201).json({
            success: true,
            message: "Workspace created successfully!",
            workspace
        });

    } catch (error) {
        console.error("Workspace creation error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create workspace"
        });
    }
};


// 2. Get all workspaces of logged-in user
export const getMyWorkspaces = async (req, res) => {
    try {
        const workspaces = await Workspace.find({
            "members.user": req.user._id
        })
            .populate("owner", "name email")
            .populate("members.user", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: workspaces.length,
            workspaces
        });

    } catch (error) {
        console.error("Fetch workspaces error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch workspaces"
        });
    }
};


// 3. Add a registered user to workspace
export const addWorkspaceMember = async (req, res) => {
    try {
        const { workspaceId } = req.params;
        const { email, role = "member" } = req.body;

        if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
            return res.status(400).json({
                message: "Invalid workspace ID"
            });
        }

        if (!email || !["admin", "member"].includes(role)) {
            return res.status(400).json({
                message: "Valid email and role are required"
            });
        }

        const workspace = await Workspace.findById(workspaceId);

        if (!workspace) {
            return res.status(404).json({
                message: "Workspace not found"
            });
        }

        if (workspace.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: "Only the workspace owner can manage members"
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(404).json({
                message: "No registered user found with this email"
            });
        }

        const alreadyMember = workspace.members.some(
            member => member.user.toString() === user._id.toString()
        );

        if (alreadyMember) {
            return res.status(409).json({
                message: "This user is already a workspace member"
            });
        }

        workspace.members.push({
            user: user._id,
            role
        });

        await workspace.save();
        await Activity.create({ workspace: workspace._id, user: req.user._id, action: "member-added", description: `Added ${user.name} to the workspace`, targetId: user._id });
        const io = req.app.get("io");
        io?.to(`workspace:${workspaceId}`).emit("workspace-members-updated", { workspaceId });
        io?.to(`workspace:${workspaceId}`).emit("activity-updated");
        await notifyUser({ io, recipient: user._id, workspace: workspace._id, actor: req.user._id, type: "member-added", message: `You were added to ${workspace.name}.` });

        await workspace.populate("members.user", "name email");

        return res.status(201).json({
            message: "Team member added successfully",
            workspace
        });

    } catch (error) {
        console.error("Add member error:", error.message);

        return res.status(500).json({
            message: "Failed to add team member"
        });
    }
};


// 4. Update member role
export const updateMemberRole = async (req, res) => {
    try {
        const { workspaceId, userId } = req.params;
        const { role } = req.body;

        if (
            !mongoose.Types.ObjectId.isValid(workspaceId) ||
            !mongoose.Types.ObjectId.isValid(userId)
        ) {
            return res.status(400).json({
                message: "Invalid workspace or user ID"
            });
        }

        if (!["admin", "member"].includes(role)) {
            return res.status(400).json({
                message: "Role must be admin or member"
            });
        }

        const workspace = await Workspace.findById(workspaceId);

        if (!workspace) {
            return res.status(404).json({
                message: "Workspace not found"
            });
        }

        if (workspace.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: "Only the workspace owner can change roles"
            });
        }

        if (workspace.owner.toString() === userId) {
            return res.status(400).json({
                message: "The workspace owner's role cannot be changed"
            });
        }

        const member = workspace.members.find(
            item => item.user.toString() === userId
        );

        if (!member) {
            return res.status(404).json({
                message: "Workspace member not found"
            });
        }

        member.role = role;

        await workspace.save();
        await Activity.create({ workspace: workspace._id, user: req.user._id, action: "role-updated", description: `Updated a member role to ${role}`, targetId: userId });
        const io = req.app.get("io");
        io?.to(`workspace:${workspaceId}`).emit("workspace-members-updated", { workspaceId });
        io?.to(`workspace:${workspaceId}`).emit("activity-updated");
        await notifyUser({ io, recipient: userId, workspace: workspace._id, actor: req.user._id, type: "role-updated", message: `Your role in ${workspace.name} was changed to ${role}.` });

        return res.status(200).json({
            message: "Member role updated successfully",
            member
        });

    } catch (error) {
        console.error("Update role error:", error.message);

        return res.status(500).json({
            message: "Failed to update member role"
        });
    }
};


// 5. Remove a workspace member
export const removeWorkspaceMember = async (req, res) => {
    try {
        const { workspaceId, userId } = req.params;

        if (
            !mongoose.Types.ObjectId.isValid(workspaceId) ||
            !mongoose.Types.ObjectId.isValid(userId)
        ) {
            return res.status(400).json({
                message: "Invalid workspace or user ID"
            });
        }

        const workspace = await Workspace.findById(workspaceId);

        if (!workspace) {
            return res.status(404).json({
                message: "Workspace not found"
            });
        }

        if (workspace.owner.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: "Only the workspace owner can remove members"
            });
        }

        if (workspace.owner.toString() === userId) {
            return res.status(400).json({
                message: "The workspace owner cannot be removed"
            });
        }

        const memberExists = workspace.members.some(
            member => member.user.toString() === userId
        );

        if (!memberExists) {
            return res.status(404).json({
                message: "Workspace member not found"
            });
        }

        workspace.members = workspace.members.filter(
            member => member.user.toString() !== userId
        );

        await workspace.save();
        await Task.updateMany({ workspace: workspace._id, assignee: userId }, { $set: { assignee: null } });
        await Activity.create({ workspace: workspace._id, user: req.user._id, action: "member-removed", description: "Removed a workspace member", targetId: userId });
        const io = req.app.get("io");
        await notifyUser({ io, recipient: userId, workspace: workspace._id, actor: req.user._id, type: "member-removed", message: `You were removed from ${workspace.name}.` });
        await io?.revokeWorkspaceUser?.(workspaceId, userId);
        io?.to(`workspace:${workspaceId}`).emit("workspace-members-updated", { workspaceId });
        io?.to(`workspace:${workspaceId}`).emit("activity-updated");

        return res.status(200).json({
            message: "Member removed successfully"
        });

    } catch (error) {
        console.error("Remove member error:", error.message);

        return res.status(500).json({
            message: "Failed to remove member"
        });
    }
};


// 6. Get workspace members
export const getWorkspaceMembers = async (req, res) => {
    try {
        const { workspaceId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
            return res.status(400).json({
                message: "Invalid workspace ID"
            });
        }

        const workspace = await Workspace.findById(workspaceId)
            .populate("owner", "name email")
            .populate("members.user", "name email");

        if (!workspace) {
            return res.status(404).json({
                message: "Workspace not found"
            });
        }

        const isOwner =
            workspace.owner._id.toString() === req.user._id.toString();

        const isMember = workspace.members.some(
            member =>
                member.user?._id.toString() === req.user._id.toString()
        );

        if (!isOwner && !isMember) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        const members = [
            {
                user: workspace.owner,
                role: "owner"
            },
            ...workspace.members
                .filter(
                    member =>
                        member.user?._id.toString() !==
                        workspace.owner._id.toString()
                )
                .map(member => ({
                    user: member.user,
                    role: member.role
                }))
        ];

        return res.status(200).json({ members });

    } catch (error) {
        console.error("Get members error:", error);

        return res.status(500).json({
            message: "Failed to fetch workspace members"
        });
    }
};
