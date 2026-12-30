import { useEffect, useState } from "react";
import axios from "axios";
import { Bell, CheckCheck } from "lucide-react";
import socket from "./socket";

import { API } from "./config";

export default function WorkspaceNotifications() {
    const [items, setItems] = useState([]);
    const [unread, setUnread] = useState(0);
    const [open, setOpen] = useState(false);
    const token = localStorage.getItem("syncspaceToken");
    const config = { headers: { Authorization: `Bearer ${token}` } };

    const load = async () => {
        try {
            const response = await axios.get(`${API}/notifications`, config);
            setItems(response.data.notifications || []);
            setUnread(response.data.unreadCount || 0);
        } catch (error) { console.error("Notifications could not be loaded", error); }
    };

    useEffect(() => {
        load();
        const receive = notification => {
            setItems(previous => [notification, ...previous.filter(item => item._id !== notification._id)].slice(0, 40));
            setUnread(previous => previous + 1);
        };
        socket.on("notification:new", receive);
        return () => socket.off("notification:new", receive);
    }, []);

    const markRead = async item => {
        if (item.readAt) return;
        try {
            await axios.patch(`${API}/notifications/${item._id}/read`, {}, config);
            setItems(previous => previous.map(row => row._id === item._id ? { ...row, readAt: new Date().toISOString() } : row));
            setUnread(previous => Math.max(0, previous - 1));
        } catch (error) { console.error("Unable to mark notification read", error); }
    };

    const markAll = async () => {
        try {
            await axios.patch(`${API}/notifications/read-all`, {}, config);
            setItems(previous => previous.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
            setUnread(0);
        } catch (error) { console.error("Unable to mark notifications read", error); }
    };

    return <div className="relative">
        <button onClick={() => setOpen(value => !value)} className="relative p-2 rounded-xl hover:bg-slate-100" aria-label="Notifications"><Bell size={20}/>{unread > 0 && <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-red-500 text-white text-[10px] flex items-center justify-center">{unread > 9 ? "9+" : unread}</span>}</button>
        {open && <div className="absolute right-0 top-12 z-50 w-[min(92vw,380px)] bg-white border shadow-xl rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b"><div><h3 className="font-bold">Notifications</h3><p className="text-xs text-slate-500">{unread} unread</p></div><button onClick={markAll} className="text-xs text-blue-600 flex items-center gap-1"><CheckCheck size={15}/> Mark all read</button></div>
            <div className="max-h-96 overflow-y-auto">{items.length === 0 ? <p className="p-6 text-sm text-center text-slate-400">You're all caught up.</p> : items.map(item => <button key={item._id} onClick={() => markRead(item)} className={`w-full text-left p-4 border-b last:border-0 hover:bg-slate-50 ${item.readAt ? "bg-white" : "bg-blue-50/60"}`}><p className="text-sm font-medium">{item.message}</p><p className="text-xs text-slate-500 mt-1">{item.workspace?.name || "Workspace"} · {new Date(item.createdAt).toLocaleString()}</p></button>)}</div>
        </div>}
    </div>;
}
