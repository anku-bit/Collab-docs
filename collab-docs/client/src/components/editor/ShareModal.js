import React, { useState } from 'react';
import { docAPI, userAPI } from '../../utils/api';
import toast from 'react-hot-toast';

export default function ShareModal({ doc, onClose, onUpdate }) {
  const [email,      setEmail]      = useState('');
  const [permission, setPermission] = useState('editor');
  const [adding,     setAdding]     = useState(false);
  const [shareLink,  setShareLink]  = useState(
    doc?.shareToken
      ? `${window.location.origin}/doc/${doc._id}?token=${doc.shareToken}`
      : null
  );
  const [generating, setGenerating] = useState(false);
  const [results,    setResults]    = useState([]);
  const [searching,  setSearching]  = useState(false);

  const searchUsers = async (q) => {
    setEmail(q);
    if (q.length < 2) { setResults([]); return; }
    setSearching(true);
    try {
      const { data } = await userAPI.search(q);
      setResults(data.users || []);
    } catch {}
    setSearching(false);
  };

  const addCollab = async (emailOrUser) => {
    const target = typeof emailOrUser === 'string' ? emailOrUser : emailOrUser.email;
    setAdding(true);
    try {
      const { data } = await docAPI.addCollaborator(doc._id, { email: target, permission });
      onUpdate(prev => ({ ...prev, collaborators: data.collaborators }));
      toast.success(`Added ${target}`);
      setEmail(''); setResults([]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add');
    }
    setAdding(false);
  };

  const removeCollab = async (userId) => {
    try {
      await docAPI.removeCollaborator(doc._id, userId);
      onUpdate(prev => ({
        ...prev,
        collaborators: prev.collaborators.filter(c => (c.user?._id || c.user) !== userId),
      }));
      toast.success('Removed');
    } catch { toast.error('Failed to remove'); }
  };

  const generateLink = async () => {
    setGenerating(true);
    try {
      const { data } = await docAPI.generateShare(doc._id);
      setShareLink(data.shareUrl);
      toast.success('Share link created');
    } catch { toast.error('Failed'); }
    setGenerating(false);
  };

  const revokeLink = async () => {
    try {
      await docAPI.revokeShare(doc._id);
      setShareLink(null);
      toast.success('Share link revoked');
    } catch { toast.error('Failed'); }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(shareLink);
    toast.success('Copied!');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="between" style={{ marginBottom: 4 }}>
          <h2 className="modal-title">Share document</h2>
          <button className="btn-icon" onClick={onClose}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
        <p className="modal-sub">Invite people to view or edit this document</p>

        {/* Add collaborator */}
        <div style={{ position: 'relative', marginBottom: 20 }}>
          <div className="flex gap-2">
            <input
              placeholder="Search by name or email…"
              value={email}
              onChange={e => searchUsers(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && email && addCollab(email)}
            />
            <select value={permission} onChange={e => setPermission(e.target.value)}
              style={{ width: 110, flexShrink: 0 }}>
              <option value="editor">Editor</option>
              <option value="viewer">Viewer</option>
            </select>
            <button className="btn btn-primary btn-sm" onClick={() => addCollab(email)} disabled={adding || !email}>
              {adding ? '…' : 'Add'}
            </button>
          </div>

          {/* Autocomplete dropdown */}
          {results.length > 0 && (
            <div style={{
              position: 'absolute', top: '100%', left: 0, right: 0,
              background: 'var(--bg-3)', border: '1px solid var(--border-md)',
              borderRadius: 'var(--radius)', marginTop: 4, zIndex: 50, overflow: 'hidden',
            }}>
              {results.map(u => (
                <div key={u._id}
                  className="dropdown-item"
                  style={{ padding: '10px 14px' }}
                  onClick={() => addCollab(u)}
                >
                  <div className="avatar" style={{ width: 28, height: 28, background: u.color || '#7c6af7', color: '#fff', fontSize: 11 }}>
                    {u.name[0].toUpperCase()}
                  </div>
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 500 }}>{u.name}</p>
                    <p style={{ fontSize: 11, color: 'var(--text-2)' }}>{u.email}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Collaborator list */}
        <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-2)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            People with access
          </p>

          {/* Owner row */}
          <div className="flex gap-2" style={{ padding: '10px 0', alignItems: 'center', borderBottom: '1px solid var(--border)' }}>
            <div className="avatar" style={{ width: 32, height: 32, background: doc?.owner?.color || '#7c6af7', color: '#fff', fontSize: 12 }}>
              {doc?.owner?.name?.[0]?.toUpperCase()}
            </div>
            <div style={{ flex: 1 }}>
              <p style={{ fontSize: 13, fontWeight: 500 }}>{doc?.owner?.name}</p>
              <p style={{ fontSize: 11, color: 'var(--text-2)' }}>{doc?.owner?.email}</p>
            </div>
            <span className="badge badge-accent">owner</span>
          </div>

          {/* Collaborators */}
          {(doc?.collaborators || []).map(c => {
            const u = c.user || {};
            return (
              <div key={c._id} className="flex gap-2"
                style={{ padding: '10px 0', alignItems: 'center', borderBottom: '1px solid var(--border)' }}>
                <div className="avatar" style={{ width: 32, height: 32, background: u.color || '#555', color: '#fff', fontSize: 12 }}>
                  {u.name?.[0]?.toUpperCase() || '?'}
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>{u.name}</p>
                  <p style={{ fontSize: 11, color: 'var(--text-2)' }}>{u.email}</p>
                </div>
                <span className={`badge ${c.permission === 'editor' ? 'badge-green' : 'badge-amber'}`}>
                  {c.permission}
                </span>
                <button className="btn-icon"
                  onClick={() => removeCollab(u._id)}
                  style={{ color: 'var(--red)' }}
                  title="Remove">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M6 18L18 6M6 6l12 12"/>
                  </svg>
                </button>
              </div>
            );
          })}
        </div>

        {/* Share link */}
        <div style={{ padding: 16, background: 'var(--bg-3)', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }}>
          <div className="between" style={{ marginBottom: 10 }}>
            <div>
              <p style={{ fontSize: 13, fontWeight: 500 }}>Share via link</p>
              <p style={{ fontSize: 12, color: 'var(--text-2)' }}>
                {shareLink ? 'Anyone with this link can access' : 'No link generated yet'}
              </p>
            </div>
            {!shareLink
              ? <button className="btn btn-ghost btn-sm" onClick={generateLink} disabled={generating}>
                  {generating ? '…' : 'Generate Link'}
                </button>
              : <button className="btn btn-danger btn-sm" onClick={revokeLink}>Revoke</button>
            }
          </div>

          {shareLink && (
            <div className="flex gap-2">
              <input readOnly value={shareLink} style={{ fontSize: 12 }} />
              <button className="btn btn-primary btn-sm" onClick={copyLink} style={{ flexShrink: 0 }}>
                Copy
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
