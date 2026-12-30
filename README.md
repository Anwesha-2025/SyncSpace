# SyncSpace

A collaborative workspace app built with React/Vite, Express, MongoDB/Mongoose and Socket.IO.

## Requirements
- Node.js 22.18+ recommended (the client toolchain dependencies may require it)
- MongoDB Atlas or local MongoDB

## Setup

### 1. Backend
```powershell
cd server
npm install
Copy-Item .env.example .env
```
Edit `server/.env` and provide your own MongoDB URI and a new JWT secret. Never commit `.env`.

```powershell
npm run dev
```
Backend: `http://localhost:5000`

### 2. Frontend
Open another terminal:
```powershell
cd client
npm install
npm run dev
```
Frontend: `http://localhost:5173`

## Main features
- User registration and login with JWT
- Create and access workspaces
- Workspace member management endpoints
- Create projects in workspaces
- Kanban task creation, assignment, status, priority and due date
- Workspace messages
- Socket.IO authenticated workspace rooms and live task/message updates
- Workspace analytics and activity feed

## Important notes
- The `.env` file is intentionally not included. Create it from `.env.example`.
- Existing MongoDB data is not included in this source archive.
- Team members must register before the owner can add them by email.
- Run the app locally and complete the manual API/UI checks before deploying. This package has not been tested against your live Atlas database.

## Real-time collaboration features

- Authenticated Socket.IO connections; workspace rooms are joined only after server-side membership verification.
- Live project/task refresh across connected workspace members.
- Live chat messages and typing indicators.
- Workspace online-presence indicators (supports multiple tabs/devices per user in one server process).
- Live team-member/role refresh; removed members are immediately removed from the workspace socket room.
- Persistent in-app notifications for member changes, project creation, task assignment/updates, and upcoming task deadlines (checked hourly).
- Live activity-feed refresh after supported workspace actions.

## Notes for local testing

Open two different browser sessions (for example, a normal window and an Incognito window) and sign in as two different registered users who belong to the same workspace. Keep the workspace open in both sessions to test presence, chat, typing, project/task updates, and notifications. The in-memory online-presence map is for a single Node.js server process; a multi-instance production deployment should use the Socket.IO Redis adapter.

## Permissions and settings
- Tasks can be deleted by their creator, a workspace admin or the owner.
- To use a different backend address, copy `client/.env.example` to `client/.env` and edit `VITE_API_URL`.
