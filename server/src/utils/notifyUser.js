import Notification from "../models/Notification.js";

export async function notifyUser({ io, recipient, workspace, actor, type, message, targetId = null }) {
    if (!recipient) return null;
    try {
        const notification = await Notification.create({ recipient, workspace, actor, type, message, targetId });
        const populated = await notification.populate([
            { path: "actor", select: "name email" },
            { path: "workspace", select: "name" }
        ]);
        io?.to(`user:${recipient}`).emit("notification:new", populated);
        return populated;
    } catch (error) {
        // Notification failure must not roll back or disguise the primary task/member action.
        console.error("Notification creation failed:", error.message);
        return null;
    }
}
