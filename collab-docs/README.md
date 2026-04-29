# 📝 CollabDocs – Real-Time Collaborative Document Editor

A production-ready Google Docs clone built with MERN + Socket.IO, featuring Operational Transformation for conflict-free concurrent editing.

---

## 🚀 Features

### Core Real-Time Features
- **Live collaborative editing** — multiple users edit simultaneously with zero conflicts
- **Operational Transformation (OT)** — server-side OT engine resolves concurrent edits automatically
- **Live cursor tracking** — see every collaborator's cursor position and selection in real time, each with a unique color
- **Presence indicators** — avatar stack shows who's currently in the document
- **Auto-save** — changes are persisted to MongoDB every 3 seconds automatically
- **Typing indicators** — see when others are typing

### Document Management
- **Rich text editor** (Quill.js) — headings, bold/italic/underline, lists, code blocks, blockquotes, links
- **Editable title** — synced in real time across all clients
- **Dashboard** — list, search, filter (all / owned / shared / starred)
- **Star / favourite** documents
- **Word count** tracking

### Access Control
- **Role-based permissions** — owner / editor / viewer per document
- **Collaborator management** — add/remove users by email or name search
- **Share links** — generate public links with configurable access (view/edit), revoke at any time
- **JWT authentication** — secure login / register

### Version History
- **Manual snapshots** — save named versions with the "Snapshot" button
- **Auto version log** — every operation logged with author and timestamp
- **Restore** — one-click restore to any saved version (current state auto-saved before restore)

### Comments
- **Inline comments** — add comments anchored to text positions
- **Resolve workflow** — mark comments resolved, toggle showing resolved
- **Real-time** — comments broadcast to all connected users instantly

---

## 🗂 Project Structure

```
collab-docs/
├── server/
│   ├── index.js                  # Express + Socket.IO bootstrap
│   ├── models/
│   │   ├── User.js               # Users with per-user cursor color
│   │   └── Document.js           # Documents, collaborators, versions, comments, OT ops
│   ├── controllers/
│   │   ├── authController.js     # register / login / me / updateProfile
│   │   └── documentController.js # full CRUD + share + versions + comments + star
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── documentRoutes.js
│   │   └── userRoutes.js         # user search
│   ├── middleware/
│   │   └── auth.js               # JWT protect + optionalAuth
│   ├── socket/
│   │   └── socketHandler.js      # The real-time core: OT, cursors, presence, auto-save
│   ├── utils/
│   │   ├── jwt.js
│   │   └── otEngine.js           # Operational Transformation engine
│   └── seeder.js                 # Demo data (3 users + 3 documents)
│
└── client/src/
    ├── App.js                    # Routes + providers
    ├── context/
    │   ├── AuthContext.js        # Global auth state
    │   └── SocketContext.js      # Socket.IO instance management
    ├── pages/
    │   ├── Login.js
    │   ├── Register.js
    │   ├── Dashboard.js          # Document grid with filters + search
    │   └── EditorPage.js         # Full editor with top bar, Quill, panels
    ├── components/
    │   ├── common/Sidebar.js     # Navigation sidebar
    │   └── editor/
    │       ├── ShareModal.js     # Share link + collaborator invite modal
    │       ├── CollabPanel.js    # Side panel — manage collaborators
    │       ├── VersionPanel.js   # Side panel — version history + restore
    │       └── CommentPanel.js   # Side panel — comments + resolve
    ├── utils/api.js              # Axios wrapper for all endpoints
    └── styles/global.css         # Full editorial dark design system
```

---

## ⚙️ Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18, React Router v6, Quill.js |
| Real-time | Socket.IO v4 (bidirectional, rooms) |
| Conflict resolution | Custom OT engine (Operational Transformation) |
| Backend | Node.js, Express.js |
| Database | MongoDB + Mongoose |
| Auth | JWT (JSON Web Tokens), bcrypt |
| Styling | Custom CSS design system (Geist + Instrument Serif) |

---

## 🔧 Setup

### Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)

### 1. Clone & Install
```bash
git clone <repo>
cd collab-docs
npm run install-all
```

### 2. Configure Environment

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**`server/.env`** — only two required fields to get started:
```env
MONGO_URI=mongodb://localhost:27017/collab-docs
JWT_SECRET=change_me_to_something_random
```

**`client/.env`** — leave defaults for local dev:
```env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_SOCKET_URL=http://localhost:5000
```

### 3. Seed Demo Data
```bash
npm run seed
```

Creates three users and three sample documents:

| Name | Email | Password |
|------|-------|----------|
| Alice Chen | alice@demo.com | password123 |
| Bob Kumar | bob@demo.com | password123 |
| Carol Smith | carol@demo.com | password123 |

### 4. Run
```bash
npm run dev
```

- Backend: http://localhost:5000
- Frontend: http://localhost:3000

---

## 🌐 API Reference

### Auth
```
POST  /api/auth/register   { name, email, password }
POST  /api/auth/login      { email, password }
GET   /api/auth/me
PUT   /api/auth/profile    { name, avatar }
```

### Documents
```
GET    /api/documents                  ?filter=all|owned|shared|starred&search=
POST   /api/documents                  { title }
GET    /api/documents/:id              ?token=shareToken
PUT    /api/documents/:id              { title, isPublic, sharePermission }
DELETE /api/documents/:id

POST   /api/documents/:id/collaborators      { email, permission }
DELETE /api/documents/:id/collaborators/:uid

POST   /api/documents/:id/share
DELETE /api/documents/:id/share

GET    /api/documents/:id/versions
POST   /api/documents/:id/versions/:rev/restore

POST   /api/documents/:id/comments          { content, range }
PUT    /api/documents/:id/comments/:cid/resolve

POST   /api/documents/:id/star
```

### Users
```
GET  /api/users/search  ?q=searchterm
```

---

## 🔌 Socket.IO Events

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `join_document` | `{ docId, token }` | Join a document room |
| `send_operation` | `{ docId, delta, revision }` | Send a Quill Delta |
| `cursor_update` | `{ docId, range }` | Broadcast cursor position |
| `title_change` | `{ docId, title }` | Update document title |
| `save_version` | `{ docId, label }` | Save a named snapshot |
| `typing` | `{ docId, isTyping }` | Typing indicator |

### Server → Client
| Event | Payload | Description |
|-------|---------|-------------|
| `document_loaded` | `{ document, permission, presence }` | Initial document state |
| `receive_operation` | `{ delta, revision, userName, color }` | Transformed delta from another user |
| `operation_ack` | `{ revision }` | Server confirmed your operation |
| `cursor_update` | `{ socketId, name, color, range }` | Another user's cursor |
| `presence_update` | `[{ socketId, name, color }]` | Full presence list |
| `user_joined` / `user_left` | `{ name, socketId }` | User presence events |
| `title_changed` | `{ title, by }` | Title changed by another user |
| `version_saved` | `{ revision, label }` | Snapshot saved |
| `error` | `{ message }` | Permission or not-found error |

---

## 🏗 OT Architecture

```
Client A (rev 5)          Server (rev 5)          Client B (rev 5)
     │                         │                         │
     │── op_A (rev=5) ────────►│                         │
     │                         │ store op_A, rev → 6     │
     │                         │◄─── op_B (rev=5) ───────│
     │                         │                         │
     │                         │ transform(op_B, op_A)   │
     │                         │   → op_B'               │
     │                         │                         │
     │◄─ op_B' (rev=6) ────────│                         │
     │◄─────────── ack(rev=6) ─│                         │
     │                         │── op_B' (rev=6) ───────►│
     │                         │── ack(rev=6) ──────────►│
     │                         │                         │
   Both converge to identical document state
```

---

## 🚢 Deployment

### Backend (Railway / Render / Fly.io)
```bash
cd server && npm start
```

Set env vars: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL=https://yourdomain.com`

### Frontend (Vercel / Netlify)
```bash
cd client && npm run build
```

Set env vars: `REACT_APP_API_URL`, `REACT_APP_SOCKET_URL`

---

## 💼 Recruiter Highlights

This project demonstrates senior-level understanding of:

- ✅ **WebSockets** — full-duplex real-time communication via Socket.IO rooms
- ✅ **Operational Transformation** — industry-standard algorithm for collaborative editing (used by Google Docs)
- ✅ **Concurrency & data consistency** — handling divergent document states across multiple clients
- ✅ **System design** — auth, RBAC, share links, version history
- ✅ **Event-driven architecture** — Socket.IO events with clean separation of concerns
- ✅ **Rich text** — Quill.js Delta format integration
- ✅ **Full MERN stack** — MongoDB, Express, React, Node.js

---

## 📄 License
MIT
