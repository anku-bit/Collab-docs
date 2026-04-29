import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { docAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import toast from 'react-hot-toast';
import ShareModal from '../components/editor/ShareModal';
import CollabPanel from '../components/editor/CollabPanel';
import VersionPanel from '../components/editor/VersionPanel';
import CommentPanel from '../components/editor/CommentPanel';

// Remote cursor colours helper
const cursorLayer = {};

export default function EditorPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const shareToken = searchParams.get('token');
  const nav = useNavigate();
  const { user } = useAuth();
  const { connect, disconnect, getSocket } = useSocket();

  // ── State ──────────────────────────────────────────────────────────────────
  const [doc,        setDoc]        = useState(null);
  const [permission, setPermission] = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [title,      setTitle]      = useState('');
  const [saveStatus, setSaveStatus] = useState('saved'); // saved | saving | unsaved
  const [presence,   setPresence]   = useState([]);
  const [panel,      setPanel]      = useState(null);   // 'share' | 'collab' | 'versions' | 'comments'
  const [comments,   setComments]   = useState([]);
  const [versions,   setVersions]   = useState([]);
  const [wordCount,  setWordCount]  = useState(0);

  const quillRef    = useRef(null);
  const editorRef   = useRef(null);
  const socketRef   = useRef(null);
  const revisionRef = useRef(0);
  const isApplying  = useRef(false);
  const titleTimer  = useRef(null);
  const remoteCursors = useRef({});

  // ── Init Quill ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (quillRef.current) return; // already inited

    const Quill = window.Quill || require('quill');
    const q = new Quill('#quill-editor', {
      theme: 'snow',
      placeholder: 'Start writing…',
      modules: {
        toolbar: [
          [{ header: [1, 2, 3, false] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ color: [] }, { background: [] }],
          [{ list: 'ordered' }, { list: 'bullet' }],
          [{ indent: '-1' }, { indent: '+1' }],
          ['blockquote', 'code-block'],
          ['link'],
          ['clean'],
        ],
      },
    });
    quillRef.current = q;

    // Word count on text change
    q.on('text-change', (delta, _, source) => {
      if (source !== 'user') return;
      const text = q.getText();
      setWordCount(text.trim().split(/\s+/).filter(Boolean).length);
      setSaveStatus('unsaved');
    });

    // Cursor selection change → broadcast
    q.on('selection-change', (range) => {
      if (!socketRef.current) return;
      socketRef.current.emit('cursor_update', { docId: id, range });
    });

    return () => {};
  }, [id]);

  // ── Load document ──────────────────────────────────────────────────────────
  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await docAPI.get(id, shareToken ? { token: shareToken } : {});
        setDoc(data.document);
        setTitle(data.document.title);
        setPermission(data.permission);
        setComments(data.document.comments || []);
        setWordCount(data.document.wordCount || 0);
        revisionRef.current = data.document.revision || 0;

        // Set initial content
        if (quillRef.current && data.document.content) {
          quillRef.current.setContents(data.document.content);
        }
      } catch (err) {
        toast.error('Could not load document');
        nav('/');
      }
      setLoading(false);
    };
    // wait for quill to init
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [id, shareToken, nav]);

  // ── Socket connection ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!id) return;
    const socket = connect();
    socketRef.current = socket;

    socket.emit('join_document', { docId: id, token: shareToken });

    // Document loaded from server
    socket.on('document_loaded', ({ document, permission: perm, presence: p }) => {
      setPermission(perm);
      setPresence(p || []);
      if (document.content && quillRef.current) {
        quillRef.current.setContents(document.content);
      }
      revisionRef.current = document.revision || 0;
    });

    // Receive remote operation
    socket.on('receive_operation', ({ delta, revision, userId, userName, color }) => {
      if (!quillRef.current) return;
      isApplying.current = true;
      try {
        quillRef.current.updateContents(delta, 'api');
        revisionRef.current = revision;
        setSaveStatus('saved');
      } finally {
        isApplying.current = false;
      }
    });

    // OT ACK
    socket.on('operation_ack', ({ revision }) => {
      revisionRef.current = revision;
      setSaveStatus('saved');
    });

    // Presence updates
    socket.on('presence_update', (list) => setPresence(list));
    socket.on('user_joined', (u) => { toast(`${u.name} joined`, { icon: '👤', duration: 2000 }); });
    socket.on('user_left',   (u) => { toast(`${u.name} left`,   { icon: '👋', duration: 2000 }); });

    // Remote cursor
    socket.on('cursor_update', ({ socketId, userId: uid, name, color, range }) => {
      renderRemoteCursor(socketId, name, color, range);
    });

    // Title
    socket.on('title_changed', ({ title: t }) => setTitle(t));

    // Version saved
    socket.on('version_saved', ({ label }) => toast.success(`Snapshot: ${label}`));

    // Error
    socket.on('error', ({ message }) => { toast.error(message); nav('/'); });

    // Wire quill text-change → socket
    if (quillRef.current) {
      const handler = (delta, _, source) => {
        if (source !== 'user' || isApplying.current) return;
        socket.emit('send_operation', {
          docId: id,
          delta,
          revision: revisionRef.current,
          source: 'user',
        });
        setSaveStatus('saving');

        // Typing indicator
        socket.emit('typing', { docId: id, isTyping: true });
      };
      quillRef.current.on('text-change', handler);
    }

    return () => {
      socket.off('document_loaded');
      socket.off('receive_operation');
      socket.off('operation_ack');
      socket.off('presence_update');
      socket.off('user_joined');
      socket.off('user_left');
      socket.off('cursor_update');
      socket.off('title_changed');
      socket.off('version_saved');
      socket.off('error');
      disconnect();
    };
    // eslint-disable-next-line
  }, [id]);

  // ── Remote cursor rendering ────────────────────────────────────────────────
  const renderRemoteCursor = useCallback((socketId, name, color, range) => {
    const quill = quillRef.current;
    if (!quill) return;

    // Remove old cursor for this socket
    const old = remoteCursors.current[socketId];
    if (old) { old.caret?.remove(); old.flag?.remove(); }

    if (!range) { delete remoteCursors.current[socketId]; return; }

    try {
      const bounds = quill.getBounds(range.index, range.length);
      if (!bounds) return;

      const editorEl = document.querySelector('#quill-editor .ql-editor');
      if (!editorEl) return;
      const editorRect = editorEl.getBoundingClientRect();

      // Caret line
      const caret = document.createElement('div');
      caret.className = 'ql-cursor-caret';
      caret.style.cssText = `
        left:${bounds.left}px; top:${bounds.top}px;
        height:${bounds.height}px; background:${color};
        position:absolute; width:2px; pointer-events:none; z-index:10;
      `;

      // Name flag
      const flag = document.createElement('div');
      flag.className = 'ql-cursor-flag';
      flag.style.cssText = `
        left:${bounds.left}px; top:${bounds.top}px;
        background:${color}; transform:translateY(-100%);
        position:absolute; z-index:11;
      `;
      flag.textContent = name;

      const container = document.querySelector('#quill-editor');
      container?.appendChild(caret);
      container?.appendChild(flag);

      remoteCursors.current[socketId] = { caret, flag };
    } catch {}
  }, []);

  // ── Title change ───────────────────────────────────────────────────────────
  const handleTitleChange = (e) => {
    const t = e.target.value;
    setTitle(t);
    clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => {
      socketRef.current?.emit('title_change', { docId: id, title: t });
      docAPI.update(id, { title: t }).catch(() => {});
    }, 800);
  };

  // ── Save version snapshot ──────────────────────────────────────────────────
  const saveVersion = () => {
    const label = prompt('Label for this version (optional):') ?? 'Snapshot';
    socketRef.current?.emit('save_version', { docId: id, label });
  };

  // ── Load versions ──────────────────────────────────────────────────────────
  const loadVersions = async () => {
    try {
      const { data } = await docAPI.getVersions(id);
      setVersions(data.versions || []);
      setPanel('versions');
    } catch { toast.error('Failed to load versions'); }
  };

  // ── Add comment ────────────────────────────────────────────────────────────
  const addComment = async (content) => {
    try {
      const { data } = await docAPI.addComment(id, { content });
      setComments(data.comments || []);
      toast.success('Comment added');
    } catch { toast.error('Failed to add comment'); }
  };

  const resolveComment = async (cid) => {
    try {
      await docAPI.resolveComment(id, cid);
      setComments(prev => prev.map(c => c._id === cid ? { ...c, resolved: true } : c));
    } catch {}
  };

  if (loading) return (
    <div className="page-loader">
      <div className="spinner" />
      <p>Loading document…</p>
    </div>
  );

  const canEdit = permission === 'owner' || permission === 'editor';
  const mePresence = presence.filter(p => p.userId !== user?._id?.toString());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', background: 'var(--bg-0)' }}>
      {/* ── Top Bar ─────────────────────────────────────────────────────────── */}
      <div className="topbar">
        {/* Back */}
        <button className="btn-icon" onClick={() => nav('/')} title="Dashboard">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M15 18l-6-6 6-6"/>
          </svg>
        </button>

        {/* Title */}
        <div className="topbar-title flex-1">
          <input
            value={title}
            onChange={handleTitleChange}
            disabled={!canEdit}
            placeholder="Untitled Document"
          />
        </div>

        {/* Save status */}
        <div className={`save-indicator ${saveStatus}`}>
          {saveStatus === 'saving' && <><span className="blink">●</span> Saving…</>}
          {saveStatus === 'saved'  && <><span>✓</span> Saved</>}
          {saveStatus === 'unsaved'&& <><span>●</span> Unsaved</>}
        </div>

        {/* Presence */}
        {mePresence.length > 0 && (
          <div className="presence-list">
            {mePresence.slice(0, 5).map(p => (
              <div key={p.socketId} className="avatar tooltip-wrap"
                style={{ width: 28, height: 28, background: p.color, color: '#fff', fontSize: 11 }}>
                {p.name?.[0]?.toUpperCase()}
                <span className="tooltip">{p.name}</span>
              </div>
            ))}
            {mePresence.length > 5 && (
              <div className="avatar" style={{ width: 28, height: 28, background: 'var(--bg-4)', color: 'var(--text-1)', fontSize: 10 }}>
                +{mePresence.length - 5}
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-2">
          {canEdit && (
            <button className="btn btn-ghost btn-sm" onClick={saveVersion} title="Save Version">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
              Snapshot
            </button>
          )}
          <button className="btn btn-ghost btn-sm" onClick={loadVersions}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
            History
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setPanel(panel === 'comments' ? null : 'comments')}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"/></svg>
            Comments {comments.filter(c => !c.resolved).length > 0 && `(${comments.filter(c => !c.resolved).length})`}
          </button>
          {permission === 'owner' && (
            <>
              <button className="btn btn-ghost btn-sm" onClick={() => setPanel(panel === 'collab' ? null : 'collab')}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
                Share
              </button>
            </>
          )}
        </div>

        {/* Permission badge */}
        <span className={`badge ${permission === 'owner' ? 'badge-accent' : permission === 'editor' ? 'badge-green' : 'badge-amber'}`}>
          {permission}
        </span>
      </div>

      {/* ── Editor Shell ─────────────────────────────────────────────────────── */}
      <div className="editor-shell" style={{ flex: 1 }}>
        {/* Main editor */}
        <div className="editor-main" ref={editorRef}>
          <div className="editor-paper" style={{ position: 'relative' }}>
            <div id="quill-editor" style={{ opacity: canEdit ? 1 : 0.85 }} />
            {!canEdit && (
              <div style={{
                position: 'absolute', top: 12, right: 12,
                background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.3)',
                borderRadius: 6, padding: '4px 10px', fontSize: 12, color: '#fbbf24',
                display: 'flex', alignItems: 'center', gap: 5,
              }}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                View only
              </div>
            )}
          </div>

          {/* Word count bar */}
          <div style={{ textAlign: 'center', padding: '8px 0', color: 'var(--text-3)', fontSize: 11 }}>
            {wordCount} words · {permission} access
          </div>
        </div>

        {/* ── Side Panel ──────────────────────────────────────────────────────── */}
        {panel === 'collab' && (
          <CollabPanel doc={doc} onClose={() => setPanel(null)} onUpdate={setDoc} />
        )}
        {panel === 'versions' && (
          <VersionPanel
            versions={versions}
            docId={id}
            onClose={() => setPanel(null)}
            onRestore={async (rev) => {
              try {
                const { data } = await docAPI.restoreVersion(id, rev);
                quillRef.current?.setContents(data.document.content);
                toast.success('Version restored!');
                setPanel(null);
              } catch { toast.error('Restore failed'); }
            }}
          />
        )}
        {panel === 'comments' && (
          <CommentPanel
            comments={comments}
            onClose={() => setPanel(null)}
            onAdd={addComment}
            onResolve={resolveComment}
            canEdit={canEdit}
          />
        )}
      </div>

      {/* Share modal */}
      {panel === 'share' && (
        <ShareModal doc={doc} onClose={() => setPanel(null)} onUpdate={setDoc} />
      )}
    </div>
  );
}
