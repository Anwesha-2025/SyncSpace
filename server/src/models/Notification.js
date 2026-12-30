import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    workspace: { type: mongoose.Schema.Types.ObjectId, ref: "Workspace", required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    type: { type: String, enum: ["member-added", "member-removed", "role-updated", "task-assigned", "task-updated", "project-created", "deadline-reminder"], required: true },
    message: { type: String, required: true, maxlength: 300 },
    targetId: { type: mongoose.Schema.Types.ObjectId, default: null },
    readAt: { type: Date, default: null }
}, { timestamps: true });

notificationSchema.index({ recipient: 1, createdAt: -1 });
export default mongoose.model("Notification", notificationSchema);
