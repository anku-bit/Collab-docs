import React, { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';

export default function CommentPanel({ comments, onClose, onAdd, onResolve, canEdit }) {
  const [input, setInput] = useState('');
  const [adding, setAdding] = useState(false);
  const [showResolved, setShowResolved] = useState(false);

  const handleAdd = async () => {
    if (!input.trim()) return;
    setAdding(true);
    await onAdd(input.trim());
    setInput('');
    setAdding(false);
  };

  const visible = comments.filter(c => showResolved ? true : !c.resolved);
  const unresolvedCount = comments.filter(c => !c.resolved).length;

  return (
    <div className="side-panel animate-fade">
      <div className="side-panel-header">
        <div className="flex gap-2" style={{ alignItems: 'center' }}>
          <span style={{ fontWeight: 600, fontSize: 14 }}>💬 Comments</span>
          {unresolvedCount > 0 && (
            <span className="badge badge-accent" style={{ fontSize: 10 }}>{unresolvedCount}</span>
          )}
        </div>
        <div className="flex gap-2">
          <button
            className="btn btn-ghost btn-sm"
            style={{ fontSize: 11 }}
            onClick={() => setShowResolved(p => !p)}
          >
            {showResolved ? 'Hide resolved' : 'Show resolved'}
          </button>
          <button className="btn-icon" onClick={onClose}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Add comment */}
      {canEdit && (
        <div style={{ padding: 12, borderBottom: '1px solid var(--border)' }}>
          <textarea
            rows={3}
            placeholder="Add a comment…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && e.metaKey) handleAdd(); }}
            style={{ resize: 'none', marginBottom: 8, fontSize: 13 }}
          />
          <div className="flex gap-2" style={{ justifyContent: 'flex-end' }}>
            <span style={{ fontSize: 11, color: 'var(--text-3)', alignSelf: 'center' }}>⌘↵ to submit</span>
            <button className="btn btn-primary btn-sm" onClick={handleAdd} disabled={adding || !input.trim()}>
              {adding ? '…' : 'Comment'}
            </button>
          </div>
        </div>
      )}

      {/* Comment list */}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {visible.length === 0 ? (
          <div className="empty-state" style={{ padding: 40 }}>
            <div className="icon" style={{ fontSize: 32 }}>💬</div>
            <p style={{ fontSize: 13 }}>
              {showResolved ? 'No comments at all' : 'No open comments'}
            </p>
            {canEdit && <p style={{ fontSize: 12 }}>Add a comment above to start the conversation.</p>}
          </div>
        ) : (
          visible.map(c => (
            <div
              key={c._id}
              className={`comment-bubble ${c.resolved ? 'resolved' : ''}`}
            >
              <div className="flex gap-2" style={{ alignItems: 'flex-start', marginBottom: 8 }}>
                <div
                  className="avatar"
                  style={{
                    width: 28, height: 28,
                    background: '#7c6af7',
                    color: '#fff', fontSize: 11, flexShrink: 0,
                  }}
                >
                  {(c.authorName || c.author?.name || '?')[0].toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div className="between">
                    <p style={{ fontSize: 12, fontWeight: 600 }}>
                      {c.authorName || c.author?.name || 'Unknown'}
                    </p>
                    <span style={{ fontSize: 10, color: 'var(--text-3)' }}>
                      {c.createdAt
                        ? formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })
                        : ''}
                    </span>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-1)', marginTop: 4, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                    {c.content}
                  </p>
                </div>
              </div>

              {/* Range indicator */}
              {c.range && (
                <p style={{ fontSize: 11, color: 'var(--text-3)', marginBottom: 6 }}>
                  📌 At position {c.range.index}
                </p>
              )}

              {/* Actions */}
              {!c.resolved && canEdit && (
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: 11 }}
                  onClick={() => onResolve(c._id)}
                >
                  ✓ Resolve
                </button>
              )}
              {c.resolved && (
                <span className="badge badge-green" style={{ fontSize: 10 }}>✓ Resolved</span>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
