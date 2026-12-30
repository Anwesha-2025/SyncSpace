import { useEffect, useState } from "react";
import axios from "axios";
import socket from "./socket";
import { Send } from "lucide-react";

import { API } from "./config";

function WorkspaceChat({ workspaceId, user }) {
    const [messages, setMessages] = useState([]);
    const [content, setContent] = useState("");
    const [error, setError] = useState("");
    const [typingNames, setTypingNames] = useState([]);
    const [hasMore, setHasMore] = useState(false);

    const token = localStorage.getItem("syncspaceToken");

    const config = {
        headers: {
            Authorization: `Bearer ${token}`
        }
    };

    const fetchMessages = async () => {
        try {
            const response = await axios.get(
                `${API}/messages/workspace/${workspaceId}`,
                config
            );

            setMessages(response.data.messages || []);
            setHasMore(Boolean(response.data.hasMore));
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to load messages."
            );
        }
    };

    const loadOlder = async () => {
        try {
            const response = await axios.get(`${API}/messages/workspace/${workspaceId}`, {
                ...config,
                params: { before: messages[0]?.createdAt }
            });
            setMessages(previous => [...response.data.messages, ...previous]);
            setHasMore(Boolean(response.data.hasMore));
        } catch {
            setError("Unable to load older messages.");
        }
    };

    useEffect(() => {
        fetchMessages();

        const receiveMessage = (message) => {
            setMessages((previous) => {
                if (previous.some((item) => item._id === message._id)) {
                    return previous;
                }

                return [...previous, message];
            });
        };

        const receiveTyping = ({ workspaceId: incomingWorkspaceId, userId, name, isTyping }) => {
            if (String(incomingWorkspaceId) !== String(workspaceId) || String(userId) === String(user._id || user.id)) return;
            setTypingNames(previous => isTyping
                ? [...new Set([...previous, name || "A teammate"])]
                : previous.filter(item => item !== (name || "A teammate")));
        };
        socket.on("new-message", receiveMessage);
        socket.on("workspace:typing", receiveTyping);

        return () => {
            socket.off("new-message", receiveMessage);
            socket.off("workspace:typing", receiveTyping);
            socket.emit("workspace:typing", { workspaceId, isTyping: false });
        };
    }, [workspaceId]);

    const sendMessage = async (e) => {
        e.preventDefault();

        if (!content.trim()) return;

        try {
            const response = await axios.post(
                `${API}/messages`,
                {
                    workspaceId,
                    content: content.trim()
                },
                config
            );

            const message = response.data.data || response.data.message;

            if (message) {
                setMessages((previous) => {
                    if (previous.some((item) => item._id === message._id)) {
                        return previous;
                    }

                    return [...previous, message];
                });
            }

            setContent("");
            socket.emit("workspace:typing", { workspaceId, isTyping: false });
            setError("");
        } catch (err) {
            setError(
                err.response?.data?.message || "Unable to send message."
            );
        }
    };

    return (
        <div className="mt-10 bg-white border border-slate-200 rounded-2xl p-5">
            <h3 className="text-xl font-bold mb-4">
                Team Discussion
            </h3>

            <div className="h-72 overflow-y-auto bg-slate-50 rounded-xl p-4 space-y-3">
                {hasMore && (
                    <button onClick={loadOlder} className="block mx-auto text-sm font-semibold text-blue-600">Load older messages</button>
                )}
                {messages.map((message) => (
                    <div
                        key={message._id}
                        className={`flex ${
                            message.sender?._id === (user._id || user.id)
                                ? "justify-end"
                                : "justify-start"
                        }`}
                    >
                        <div className="max-w-[80%] bg-white border rounded-xl p-3">
                            <p className="text-xs font-bold text-blue-600 mb-1">
                                {message.sender?.name || "Member"}
                            </p>

                            <p className="text-sm break-words">
                                {message.content}
                            </p>

                            <p className="text-xs text-slate-400 mt-2">
                                {new Date(
                                    message.createdAt
                                ).toLocaleTimeString()}
                            </p>
                        </div>
                    </div>
                ))}
            </div>

            {error && (
                <p className="text-sm text-red-600 mt-2">
                    {error}
                </p>
            )}

            {typingNames.length > 0 && <p className="text-xs text-blue-600 mt-2">{typingNames.join(", ")} {typingNames.length === 1 ? "is" : "are"} typing...</p>}

            <form
                onSubmit={sendMessage}
                className="flex gap-2 mt-4"
            >
                <input
                    value={content}
                    onChange={(e) => {
                        setContent(e.target.value);
                        socket.emit("workspace:typing", { workspaceId, isTyping: Boolean(e.target.value.trim()) });
                    }}
                    placeholder="Write a message..."
                    className="flex-1 border rounded-xl px-4 py-3"
                    maxLength={2000}
                />

                <button
                    type="submit"
                    disabled={!content.trim()}
                    className="bg-blue-600 text-white rounded-xl px-4 disabled:opacity-50"
                >
                    <Send size={18} />
                </button>
            </form>
        </div>
    );
}

export default WorkspaceChat;