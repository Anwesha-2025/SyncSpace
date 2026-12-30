
import mongoose from "mongoose";

const activitySchema = new mongoose.Schema(
    {
        workspace: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Workspace",
            required: true
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        action: {
            type: String,
            required: true,
            enum: [
                "workspace-created",
                "member-added",
                "member-removed",
                "role-updated",
                "project-created",
                "task-created",
                "task-updated",
                "task-deleted",
                "message-sent"
            ]
        },
        description: {
            type: String,
            required: true,
            maxlength: 300
        },
        targetId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
        }
    },
    { timestamps: true }
);

activitySchema.index({ workspace: 1, createdAt: -1 });

export default mongoose.model("Activity", activitySchema);
