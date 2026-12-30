import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { UserPlus, Trash2, Shield, Circle } from "lucide-react";
import socket from "./socket";

import { API } from "./config";

export default function WorkspaceTeam({ workspace, currentUser }) {
    const [members, setMembers] = useState([]);
    const [onlineIds, setOnlineIds] = useState([]);
    const [email, setEmail] = useState("");
    const [role, setRole] = useState("member");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const token = localStorage.getItem("syncspaceToken");
    const config = { headers: { Authorization: `Bearer ${token}` } };
    const isOwner = String(workspace.owner?._id || workspace.owner) === String(currentUser._id || currentUser.id);

    const fetchMembers = useCallback(async () => {
        try {
            const response = await axios.get(`${API}/workspaces/${workspace._id}/members`, config);
            setMembers(response.data.members || []);
        } catch (err) {
            setError(err.response?.data?.message || "Unable to load team members.");
        }
    }, [workspace._id]);

    useEffect(() => {
        fetchMembers();
        const onMembersUpdated = ({ workspaceId } = {}) => {
            if (!workspaceId || String(workspaceId) === String(workspace._id)) fetchMembers();
        };
        const onPresence = ({ workspaceId, onlineUserIds } = {}) => {
            if (String(workspaceId) === String(workspace._id)) setOnlineIds(onlineUserIds || []);
        };
        const onRevoked = ({ workspaceId } = {}) => {
            if (String(workspaceId) === String(workspace._id)) setError("Your access to this workspace was removed.");
        };
        socket.on("workspace-members-updated", onMembersUpdated);
        socket.on("presence:changed", onPresence);
        socket.on("workspace-access-revoked", onRevoked);
        socket.emit("join-workspace", workspace._id);
        return () => {
            socket.off("workspace-members-updated", onMembersUpdated);
            socket.off("presence:changed", onPresence);
            socket.off("workspace-access-revoked", onRevoked);
        };
    }, [workspace._id, fetchMembers]);

    const addMember = async (event) => {
        event.preventDefault();
        setBusy(true); setError(""); setNotice("");
        try {
            await axios.post(`${API}/workspaces/${workspace._id}/members`, { email: email.trim(), role }, config);
            setEmail(""); setNotice("Team member added successfully.");
            await fetchMembers();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to add member.");
        } finally { setBusy(false); }
    };

    const changeRole = async (member, nextRole) => {
        try {
            setError("");
            await axios.put(`${API}/workspaces/${workspace._id}/members/${member.user._id}`, { role: nextRole }, config);
            await fetchMembers();
        } catch (err) { setError(err.response?.data?.message || "Unable to update role."); }
    };

    const removeMember = async (member) => {
        if (!window.confirm(`Remove ${member.user.name} from this workspace?`)) return;
        try {
            setError("");
            await axios.delete(`${API}/workspaces/${workspace._id}/members/${member.user._id}`, config);
            await fetchMembers();
        } catch (err) { setError(err.response?.data?.message || "Unable to remove member."); }
    };

    return (
        <section className="mt-10 bg-white border rounded-2xl p-5 md:p-6">
            <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
                <div><h3 className="text-xl font-bold">Team Members</h3><p className="text-sm text-slate-500">Live team presence and access management</p></div>
                <span className="text-sm text-slate-500">{onlineIds.length} online</span>
            </div>
            {error && <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {notice && <p className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
            <div className="divide-y">
                {members.map((member) => {
                    const person = member.user || {};
                    const isOnline = onlineIds.includes(String(person._id));
                    const isWorkspaceOwner = member.role === "owner";
                    return <div key={person._id} className="py-3 flex flex-wrap items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold">{(person.name || "U").slice(0, 1).toUpperCase()}</div>
                        <div className="min-w-0 flex-1"><p className="font-semibold">{person.name || "Member"} {String(person._id) === String(currentUser._id || currentUser.id) && <span className="text-xs text-slate-400">(you)</span>}</p><p className="text-xs text-slate-500">{person.email}</p></div>
                        <span className={`text-xs flex items-center gap-1 ${isOnline ? "text-green-700" : "text-slate-400"}`}><Circle size={8} fill="currentColor"/>{isOnline ? "Online" : "Offline"}</span>
                        {isOwner && !isWorkspaceOwner ? <div className="flex items-center gap-2"><select value={member.role} onChange={e => changeRole(member, e.target.value)} className="border rounded-lg px-2 py-2 text-sm"><option value="member">Member</option><option value="admin">Admin</option></select><button onClick={() => removeMember(member)} title="Remove member" className="p-2 text-red-600 hover:bg-red-50 rounded-lg"><Trash2 size={17}/></button></div> : <span className="text-xs bg-slate-100 rounded-full px-3 py-2 capitalize flex items-center gap-1"><Shield size={13}/>{member.role}</span>}
                    </div>;
                })}
                {members.length === 0 && <p className="py-5 text-sm text-slate-500">No members found.</p>}
            </div>
            {isOwner && <form onSubmit={addMember} className="mt-5 pt-5 border-t flex flex-col sm:flex-row gap-2">
                <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Teammate's registered email" className="flex-1 min-w-0 border rounded-xl px-4 py-3"/>
                <select value={role} onChange={e => setRole(e.target.value)} className="border rounded-xl px-3 py-3"><option value="member">Member</option><option value="admin">Admin</option></select>
                <button disabled={busy} className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl px-4 py-3 flex items-center justify-center gap-2"><UserPlus size={17}/>{busy ? "Adding..." : "Add member"}</button>
            </form>}
            {!isOwner && <p className="text-xs text-slate-400 mt-4">Only the workspace owner can add, remove or change member roles.</p>}
        </section>
    );
}
