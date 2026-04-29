import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { docAPI } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import Sidebar from '../components/common/Sidebar';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [docs, setDocs]         = useState([]);
  const [loading, setLoading]   = useState(true);
  const [search, setSearch]     = useState('');
  const [filter, setFilter]     = useState('all');
  const [creating, setCreating] = useState(false);
  const [openMenu, setOpenMenu] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await docAPI.list({ filter, search: search || undefined });
      setDocs(data.documents || []);
    } catch { toast.error('Failed to load documents'); }
    setLoading(false);
  }, [filter, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setTimeout(load, 300); return () => clearTimeout(t); }, [search]);

  const createDoc = async () => {
    setCreating(true);
    try {
      const { data } = await docAPI.create({ title: 'Untitled Document' });
      nav(`/doc/${data.document._id}`);
    } catch { toast.error('Failed to create document'); setCreating(false); }
  };

  const deleteDoc = async (id, e) => {
    e.stopPropagation();
    if (!window.confirm('Delete this document?')) return;
    try {
      await docAPI.delete(id);
      setDocs(prev => prev.filter(d => d._id !== id));
      toast.success('Deleted');
    } catch { toast.error('Delete failed'); }
    setOpenMenu(null);
  };

  const starDoc = async (id, e) => {
    e.stopPropagation();
    try {
      await docAPI.star(id);
      setDocs(prev => prev.map(d => {
        if (d._id !== id) return d;
        const isStarred = d.starred?.includes(user._id);
        return { ...d, starred: isStarred ? d.starred.filter(s => s !== user._id) : [...(d.starred || []), user._id] };
      }));
    } catch {}
    setOpenMenu(null);
  };

  const isOwner   = doc => doc.owner?._id === user?._id || doc.owner === user?._id;
  const isStarred = doc => doc.starred?.some(s => s === user?._id || s?._id === user?._id);

  // Card preview lines (decorative)
  const previewLines = (n = 6) =>
    Array.from({ length: n }, (_, i) => (
      <div key={i} style={{ width: `${60 + Math.sin(i * 2.5) * 30}%`, opacity: i === 0 ? 0.8 : 0.35 + i * 0.03 }} />
    ));

  return (
    <div className="app-shell">
      <Sidebar activeFilter={filter} setActiveFilter={setFilter} />

      <main className="main-content">
        {/* Header */}
        <div className="dashboard-header">
          <div className="between" style={{ paddingBottom: 20 }}>
            <div>
              <h1 className="dashboard-title">
                {filter === 'all'    && 'All Documents'}
                {filter === 'owned'  && 'My Documents'}
                {filter === 'shared' && 'Shared with me'}
                {filter === 'starred'&& 'Starred'}
              </h1>
              <p className="dashboard-sub">
                {docs.length} document{docs.length !== 1 ? 's' : ''} &nbsp;·&nbsp; Welcome back, {user?.name?.split(' ')[0]}
              </p>
            </div>
            <button className="btn btn-primary" onClick={createDoc} disabled={creating}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14"/></svg>
              {creating ? 'Creating…' : 'New Document'}
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="search-bar">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" style={{ color: 'var(--text-3)', flexShrink: 0 }}>
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input placeholder="Search documents…" value={search} onChange={e => setSearch(e.target.value)} />
        </div>

        {/* Grid */}
        {loading ? (
          <div className="center" style={{ height: 300 }}><div className="spinner" /></div>
        ) : (
          <div className="doc-grid">
            {/* New doc card */}
            <div className="doc-card doc-card-new" onClick={createDoc}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 5v14M5 12h14"/></svg>
              <span style={{ fontSize: 13 }}>New document</span>
            </div>

            {docs.map(doc => (
              <div key={doc._id} className="doc-card card-interactive" onClick={() => nav(`/doc/${doc._id}`)}>
                {/* Preview */}
                <div className="doc-card-preview">
                  <div className="doc-card-lines">
                    <div style={{ height: 12, width: '70%', borderRadius: 4, background: '#e2e8f0', marginBottom: 10 }} />
                    {previewLines()}
                  </div>
                  {/* Badges */}
                  <div style={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 4 }}>
                    {isStarred(doc) && <span style={{ fontSize: 14 }}>⭐</span>}
                    {!isOwner(doc) && <span className="badge badge-accent" style={{ fontSize: 10 }}>Shared</span>}
                  </div>
                </div>

                {/* Body */}
                <div className="doc-card-body">
                  <div className="between">
                    <p className="doc-card-title truncate" style={{ flex: 1 }}>{doc.title || 'Untitled'}</p>
                    <div style={{ position: 'relative' }}>
                      <button className="btn-icon" style={{ padding: '3px 5px', fontSize: 16, lineHeight: 1 }}
                        onClick={e => { e.stopPropagation(); setOpenMenu(openMenu === doc._id ? null : doc._id); }}>
                        ···
                      </button>
                      {openMenu === doc._id && (
                        <div className="dropdown" style={{ minWidth: 160 }} onClick={e => e.stopPropagation()}>
                          <div className="dropdown-item" onClick={() => nav(`/doc/${doc._id}`)}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                            Open
                          </div>
                          <div className="dropdown-item" onClick={e => starDoc(doc._id, e)}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"/></svg>
                            {isStarred(doc) ? 'Unstar' : 'Star'}
                          </div>
                          {isOwner(doc) && <>
                            <div className="dropdown-sep" />
                            <div className="dropdown-item danger" onClick={e => deleteDoc(doc._id, e)}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                              Delete
                            </div>
                          </>}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="doc-card-meta">
                    <div className="avatar" style={{ width: 18, height: 18, background: doc.owner?.color || '#7c6af7', color: '#fff', fontSize: 9 }}>
                      {doc.owner?.name?.[0]?.toUpperCase()}
                    </div>
                    <span className="truncate">{isOwner(doc) ? 'Me' : doc.owner?.name}</span>
                    <span>·</span>
                    <span>{formatDistanceToNow(new Date(doc.updatedAt), { addSuffix: true })}</span>
                  </div>
                  {doc.wordCount > 0 && (
                    <p style={{ fontSize: 11, color: 'var(--text-3)', marginTop: 4 }}>{doc.wordCount} words</p>
                  )}
                </div>
              </div>
            ))}

            {docs.length === 0 && !loading && (
              <div style={{ gridColumn: '1 / -1' }}>
                <div className="empty-state">
                  <div className="icon">📄</div>
                  <p style={{ fontWeight: 500 }}>No documents found</p>
                  <p style={{ fontSize: 13 }}>
                    {filter === 'shared' ? 'No documents have been shared with you yet.' :
                     filter === 'starred' ? 'Star documents to find them quickly.' :
                     'Create your first document to get started.'}
                  </p>
                  {filter === 'all' && <button className="btn btn-primary" onClick={createDoc}>Create Document</button>}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Close dropdown on outside click */}
      {openMenu && <div style={{ position: 'fixed', inset: 0, zIndex: 100 }} onClick={() => setOpenMenu(null)} />}
    </div>
  );
}
