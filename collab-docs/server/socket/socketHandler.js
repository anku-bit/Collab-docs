/**
 * Socket.IO Handler
 * ─────────────────
 * Manages real-time collaboration:
 *  • Document joining / leaving rooms
 *  • OT-based delta synchronisation
 *  • Live cursor / selection broadcasting
 *  • Presence (who is online in a document)
 *  • Title changes
 *  • Auto-save + version snapshots
 *  • Comments broadcast
 */

const Document = require('../models/Document');
const { verify } = require('../utils/jwt');
const User = require('../models/User');
const OTEngine = require('../utils/otEngine');

// In-memory store: docId → Map<socketId, {userId, name, color, cursor, selection}>
const docPresence = new Map();

// Pending save timers per document
const saveTimers = new Map();

const AUTOSAVE_DELAY = 3000; // ms

module.exports = (io) => {

  // ── Auth handshake ──────────────────────────────────────────────────────────
  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (token) {
      const decoded = verify(token);
      if (decoded) {
        const user = await User.findById(decoded.id).select('name color _id');
        if (user) { socket.user = user; return next(); }
      }
    }
    // Allow anonymous (read-only via share link)
    socket.user = null;
    next();
  });

  io.on('connection', (socket) => {
    const uid   = socket.user?._id?.toString();
    const uname = socket.user?.name  || 'Anonymous';
    const ucolor= socket.user?.color || '#999';

    // ── JOIN DOCUMENT ─────────────────────────────────────────────────────────
    socket.on('join_document', async ({ docId, token: shareToken }) => {
      try {
        const doc = await Document.findById(docId)
          .populate('owner', 'name color')
          .populate('collaborators.user', 'name color');

        if (!doc) return socket.emit('error', { message: 'Document not found' });

        // Permission check
        let permission = null;
        if (uid) {
          if (doc.owner._id.toString() === uid) permission = 'owner';
          else {
            const c = doc.collaborators.find(c => c.user._id.toString() === uid);
            if (c) permission = c.permission;
          }
        }
        if (!permission && doc.shareToken && shareToken === doc.shareToken) {
          permission = doc.sharePermission;
        }
        if (!permission && doc.isPublic) permission = doc.sharePermission;
        if (!permission) return socket.emit('error', { message: 'Access denied' });

        socket.join(docId);
        socket.currentDoc = docId;
        socket.permission = permission;

        // Register presence
        if (!docPresence.has(docId)) docPresence.set(docId, new Map());
        docPresence.get(docId).set(socket.id, {
          socketId: socket.id,
          userId: uid,
          name: uname,
          color: ucolor,
          cursor: null,
          selection: null,
        });

        // Send the full document to this socket
        socket.emit('document_loaded', {
          document: doc,
          permission,
          presence: Array.from(docPresence.get(docId).values()),
        });

        // Announce new user to others
        socket.to(docId).emit('user_joined', {
          socketId: socket.id,
          userId: uid,
          name: uname,
          color: ucolor,
        });

        // Broadcast updated presence list to room
        io.to(docId).emit('presence_update', Array.from(docPresence.get(docId).values()));

      } catch (err) {
        console.error('join_document error:', err);
        socket.emit('error', { message: 'Failed to load document' });
      }
    });

    // ── SEND OPERATION (Delta) ────────────────────────────────────────────────
    socket.on('send_operation', async ({ docId, delta, revision, source }) => {
      if (!socket.permission || socket.permission === 'viewer') return;
      if (!delta || !docId) return;

      try {
        const doc = await Document.findById(docId);
        if (!doc) return;

        // ── OT: Transform if revisions diverged ───────────────────────────────
        let transformedDelta = delta;
        if (revision < doc.revision) {
          // Get operations since client's revision
          const missedOps = doc.operations.filter(op => op.revision > revision);
          for (const missedOp of missedOps) {
            if (missedOp.type !== 'retain') {
              // Reconstruct delta-like op from stored op
              const serverDelta = missedOp.content
                ? [{ retain: missedOp.position }, { insert: missedOp.content }]
                : [{ retain: missedOp.position }, { delete: missedOp.length }];
              transformedDelta = { ops: OTEngine.transform(serverDelta, transformedDelta.ops || transformedDelta) };
            }
          }
        }

        // Compose onto document
        doc.content = OTEngine.compose(doc.content, transformedDelta);
        doc.revision += 1;
        doc.lastEditedBy = uid ? require('mongoose').Types.ObjectId.createFromHexString(uid) : doc.lastEditedBy;
        doc.lastEditedByName = uname;

        // Update word count
        const plainText = (doc.content?.ops || []).map(op => typeof op.insert === 'string' ? op.insert : '').join('');
        doc.plainText = plainText;
        doc.wordCount = plainText.trim().split(/\s+/).filter(Boolean).length;

        // Log operation
        doc.operations.push({
          type: delta.ops?.some(op => op.delete) ? 'delete' : 'insert',
          position: 0,
          content: JSON.stringify(transformedDelta).slice(0, 500),
          revision: doc.revision,
          userId: uid || null,
          userName: uname,
        });

        // Schedule auto-save
        scheduleAutoSave(docId, doc);

        // Broadcast transformed op to all OTHER clients in room
        socket.to(docId).emit('receive_operation', {
          delta: transformedDelta,
          revision: doc.revision,
          userId: uid,
          userName: uname,
          color: ucolor,
        });

        // ACK to sender with server revision
        socket.emit('operation_ack', { revision: doc.revision });

      } catch (err) {
        console.error('send_operation error:', err);
        socket.emit('operation_error', { message: 'Operation failed' });
      }
    });

    // ── CURSOR / SELECTION ────────────────────────────────────────────────────
    socket.on('cursor_update', ({ docId, range }) => {
      const presence = docPresence.get(docId);
      if (presence?.has(socket.id)) {
        const user = presence.get(socket.id);
        user.cursor = range?.index ?? null;
        user.selection = range;
      }
      socket.to(docId).emit('cursor_update', {
        socketId: socket.id,
        userId: uid,
        name: uname,
        color: ucolor,
        range,
      });
    });

    // ── TITLE CHANGE ──────────────────────────────────────────────────────────
    socket.on('title_change', async ({ docId, title }) => {
      if (!socket.permission || socket.permission === 'viewer') return;
      try {
        await Document.findByIdAndUpdate(docId, { title });
        socket.to(docId).emit('title_changed', { title, by: uname });
      } catch (err) { console.error('title_change error:', err); }
    });

    // ── SAVE VERSION SNAPSHOT ─────────────────────────────────────────────────
    socket.on('save_version', async ({ docId, label }) => {
      if (!socket.permission || socket.permission === 'viewer') return;
      try {
        const doc = await Document.findById(docId);
        if (!doc) return;
        doc.versions.push({
          revision: doc.revision,
          content: doc.content,
          savedBy: uid ? require('mongoose').Types.ObjectId.createFromHexString(uid) : null,
          savedByName: uname,
          label: label || `Version by ${uname}`,
        });
        await doc.save();
        io.to(docId).emit('version_saved', { revision: doc.revision, label: label || `Version by ${uname}`, by: uname });
      } catch (err) { console.error('save_version error:', err); }
    });

    // ── COMMENT broadcast ─────────────────────────────────────────────────────
    socket.on('comment_added', ({ docId, comment }) => {
      socket.to(docId).emit('comment_added', comment);
    });

    // ── TYPING indicator ──────────────────────────────────────────────────────
    socket.on('typing', ({ docId, isTyping }) => {
      socket.to(docId).emit('user_typing', { socketId: socket.id, name: uname, color: ucolor, isTyping });
    });

    // ── DISCONNECT ────────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      const docId = socket.currentDoc;
      if (!docId) return;

      const presence = docPresence.get(docId);
      if (presence) {
        presence.delete(socket.id);
        if (presence.size === 0) docPresence.delete(docId);
      }

      socket.to(docId).emit('user_left', { socketId: socket.id, userId: uid, name: uname });
      io.to(docId).emit('presence_update', presence ? Array.from(presence.values()) : []);
    });
  });

  // ── Auto-save helper ────────────────────────────────────────────────────────
  function scheduleAutoSave(docId, doc) {
    if (saveTimers.has(docId)) clearTimeout(saveTimers.get(docId));
    saveTimers.set(docId, setTimeout(async () => {
      try {
        await doc.save();
        saveTimers.delete(docId);
      } catch (err) { console.error('autosave error:', err); }
    }, AUTOSAVE_DELAY));
  }
};
