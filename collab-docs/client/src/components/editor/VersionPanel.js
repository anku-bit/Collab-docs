import React, { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';

export default function VersionPanel({ versions, docId, onClose, onRestore }) {
  const [restoring, setRestoring] = useState(null);

  const handleRestore = async (rev) => {
    if (!window.confirm(`Restore to revision ${rev}? Current content will be saved as a snapshot.`)) return;
    setRestoring(rev);
    await onRestore(rev);
    setRestoring(null);
  };

  return (
    <div className="side-panel animate-fade">
      <div className="side-panel-header">
        <span style={{ fontWeight: 600, fontSize: 14 }}>🕑 Version History</span>
        <button className="btn-icon" onClick={onClose}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 18L18 6M6 6l12 12"/>
          </svg>
        </button>
      </div>

      <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)', fontSize: 12, color: 'var(--text-2)' }}>
        {versions.length} saved version{versions.length !== 1 ? 's' : ''} · Restoring will save a snapshot of current content.
      </div>

      <div style={{ flex: 1, overflowY: 'auto' }}>
        {versions.length === 0 ? (
          <div className="empty-state" style={{ padding: 40 }}>
            <div className="icon" style={{ fontSize: 32 }}>🕑</div>
            <p style={{ fontSize: 13 }}>No saved versions yet</p>
            <p style={{ fontSize: 12 }}>Use the "Snapshot" button in the toolbar to save a version.</p>
          </div>
        ) : (
          versions.map((v, i) => (
            <div key={v._id || i} className="version-item">
              <div className="between" style={{ marginBottom: 6 }}>
                <div>
                  <p style={{ fontSize: 13, fontWeight: 500 }}>
                    {v.label || `Version ${v.revision}`}
                  </p>
                  <p style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>
                    By {v.savedByName || 'Unknown'} ·{' '}
                    {v.savedAt
                      ? formatDistanceToNow(new Date(v.savedAt), { addSuffix: true })
                      : 'Unknown time'}
                  </p>
                </div>
                <span className="badge badge-accent" style={{ fontSize: 10 }}>
                  rev {v.revision}
                </span>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                style={{ fontSize: 11 }}
                onClick={() => handleRestore(v.revision)}
                disabled={restoring === v.revision}
              >
                {restoring === v.revision ? 'Restoring…' : '↩ Restore this version'}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
