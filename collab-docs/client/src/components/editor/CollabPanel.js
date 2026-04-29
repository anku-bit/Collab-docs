import React, { useState } from 'react';
import { docAPI, userAPI } from '../../utils/api';
import toast from 'react-hot-toast';

export default function CollabPanel({ doc, onClose, onUpdate }) {
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState('editor');
  const [adding, setAdding] = useState(false);
  const [results, setResults] = useState([]);

  const searchUsers = async (q) => {
    setEmail(q);
    if (q.length < 2) { setResults([]); return; }
    try {
      const { data } = await userAPI.search(q);
      setResults(data.users || []);
    } catch {}
  };

  const addCollab = async (emailOrUser) => {
    const target = typeof emailOrUser === 'string' ? emailOrUser : emailOrUser.email;
    if (!target) return;
    setAdding(true);
    try {
      const { data } = await docAPI.addCollaborator(doc._id, { email: target, permission });
      onUpdate(prev => ({ ...prev, collaborators: data.collaborators }));
      toast.success(`Added ${target}`);
      setEmail(''); setResults([]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    }
    setAdding(false);
  };

  const removeCollab = async (userId) => {
    try {
      await docAPI.removeCollaborator(doc._id, userId);
      onUpdate(prev => ({
        ...prev,
        collaborators: prev.collaborators.filter(c => {
          const id = c.user?._id || c.user;
          return id !== userId;
        }),
      }));
      toast.success('Removed');
    } catch { toast.error('Failed to remove'); }
  };

  const permBadge = (p) => p === 'editor' ? 'badge-green' : p === 'owner' ? 'badge-accent' : 'badge-amber';

  return (
    <div className="side-panel animate-fade">
      <div className="side-panel-header">
        <span style={{ fontWeight: 600, fontSize: 14 }}>👥 Collaborators</span>
        <button className="btn-icon" onClick={onClose}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>

      <div style={{ padding: 14, borderBottom: '1px solid var(--border)' }}>
        <p style={{ fontSize: 12, color: 'var(--text-2)', marginBottom: 10 }}>Invite by email or name</p>
        <div style={{ position: 'relative' }}>
          <input
            placeholder="Search users…"
            value={email}
            onChange={e => searchUsers(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && email && addCollab(email)}
            style={{ marginBottom: 8 }}
          />
          {results.length > 0 && (
            <div style={{
              position: 'absolute', top: '100%', left: 0, right: 0,
              background: 'var(--bg-3)', border: '1px solid var(--border-md)',
              borderRadius: 'var(--radius)', zIndex: 50, overflow: 'hidden',
            }}>
              {results.map(u => (
                <div key={u._id} className="dropdown-item"
                  style={{ padding: '10px 12px' }}
                  onClick={() => addCollab(u)}>
                  <div className="avatar" style={{ width: 26, height: 26, background: u.color || '#7c6af7', color: '#fff', fontSize: 10 }}>
                    {u.name[0].toUpperCase()}
                  </div>
                  <div>
                    <p style={{ fontSize: 12, fontWeight: 500 }}>{u.name}</p>
                    <p style={{ fontSize: 11, color: 'var(--text-2)' }}>{u.email}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          <select value={permission} onChange={e => setPermission(e.target.value)} style={{ flex: 1, fontSize: 13 }}>
            <option value="editor">Can edit</option>
            <option value="viewer">Can view</option>
          </select>
          <button className="btn btn-primary btn-sm" onClick={() => addCollab(email)} disabled={adding || !email}>
            {adding ? '…' : 'Invite'}
          </button>
        </div>
      </div>

      {/* People list */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {/* Owner */}
        <div className="flex gap-2" style={{ padding: '12px 14px', alignItems: 'center', borderBottom: '1px solid var(--border)' }}>
          <div className="avatar" style={{ width: 30, height: 30, background: doc?.owner?.color || '#7c6af7', color: '#fff', fontSize: 12 }}>
            {doc?.owner?.name?.[0]?.toUpperCase()}
          </div>
          <div style={{ flex: 1, overflow: 'hidden' }}>
            <p style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc?.owner?.name}</p>
            <p style={{ fontSize: 11, color: 'var(--text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{doc?.owner?.email}</p>
          </div>
          <span className="badge badge-accent" style={{ fontSize: 10 }}>owner</span>
        </div>

        {(doc?.collaborators || []).map(c => {
          const u = c.user || {};
          const uid = u._id || u;
          return (
            <div key={c._id || uid} className="flex gap-2"
              style={{ padding: '12px 14px', alignItems: 'center', borderBottom: '1px solid var(--border)' }}>
              <div className="avatar" style={{ width: 30, height: 30, background: u.color || '#555', color: '#fff', fontSize: 12 }}>
                {u.name?.[0]?.toUpperCase() || '?'}
              </div>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <p style={{ fontSize: 13, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name || 'Unknown'}</p>
                <p style={{ fontSize: 11, color: 'var(--text-2)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email}</p>
              </div>
              <span className={`badge ${permBadge(c.permission)}`} style={{ fontSize: 10 }}>{c.permission}</span>
              <button className="btn-icon" onClick={() => removeCollab(uid)} style={{ color: 'var(--red)' }} title="Remove">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 18L18 6M6 6l12 12"/>
                </svg>
              </button>
            </div>
          );
        })}

        {(doc?.collaborators || []).length === 0 && (
          <div className="empty-state" style={{ padding: 32 }}>
            <div className="icon" style={{ fontSize: 32 }}>👥</div>
            <p style={{ fontSize: 13 }}>No collaborators yet</p>
          </div>
        )}
      </div>
    </div>
  );
}
