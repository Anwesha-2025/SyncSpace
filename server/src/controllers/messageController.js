
import mongoose from "mongoose";
import Message from "../models/Message.js";
import Workspace from "../models/Workspace.js";

// Send a workspace message
export const sendMessage = async (req, res) => {
    try {
        const { workspaceId, content } = req.body;

        if (!workspaceId || !mongoose.Types.ObjectId.isValid(workspaceId)) {
            return res.status(400).json({
                success: false,
                message: "Valid workspace ID is required"
            });
        }

        if (!content || !content.trim()) {
            return res.status(400).json({
                success: false,
                message: "Message cannot be empty"
            });
        }

        const workspace = await Workspace.findOne({
            _id: workspaceId,
            "members.user": req.user._id
        });

        if (!workspace) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this workspace"
            });
        }

        const message = await Message.create({
            workspace: workspaceId,
            sender: req.user._id,
            content: content.trim()
        });

        const populatedMessage = await Message.findById(message._id)
            .populate("sender", "name email");

        const io = req.app.get("io");
        io?.to(`workspace:${workspaceId}`).emit("new-message", populatedMessage);

        return res.status(201).json({
            success: true,
            message: "Message sent successfully!",
            data: populatedMessage
        });

    } catch (error) {
        console.error("Message error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to send message"
        });
    }
};


// Get workspace messages
export const getMessages = async (req, res) => {
    try {
        const { workspaceId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(workspaceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid workspace ID"
            });
        }

        const workspace = await Workspace.findOne({
            _id: workspaceId,
            "members.user": req.user._id
        });

        if (!workspace) {
            return res.status(403).json({
                success: false,
                message: "You are not a member of this workspace"
            });
        }

        const before = new Date(String(req.query.before || ""));
        const filter = { workspace: workspaceId };
        if (!Number.isNaN(before.getTime())) filter.createdAt = { $lt: before };

        const page = await Message.find(filter)
            .populate("sender", "name email")
            .sort({ createdAt: -1 })
            .limit(51);
        const hasMore = page.length > 50;
        const messages = page.slice(0, 50).reverse();

        return res.status(200).json({
            success: true,
            count: messages.length,
            hasMore,
            messages
        });

    } catch (error) {
        console.error("Fetch messages error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch messages"
        });
    }
};
