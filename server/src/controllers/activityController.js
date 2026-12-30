
import mongoose from "mongoose";
import Activity from "../models/Activity.js";
import Workspace from "../models/Workspace.js";

export const getWorkspaceActivity = async (req, res) => {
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

        const activities = await Activity.find({
            workspace: workspaceId,
            action: { $ne: "message-sent" }
        })
            .populate("user", "name email")
            .sort({ createdAt: -1 })
            .limit(50);

        return res.status(200).json({ activities });

    } catch (error) {
        console.error("Activity fetch error:", error);

        return res.status(500).json({
            message: "Failed to fetch activities"
        });
    }
};
