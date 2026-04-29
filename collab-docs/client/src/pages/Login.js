import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const onSubmit = async e => {
    e.preventDefault();
    setBusy(true);
    try {
      await login(form.email, form.password);
      nav('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    }
    setBusy(false);
  };

  const fillDemo = (email) => setForm({ email, password: 'password123' });

  return (
    <div className="auth-page">
      <div className="auth-card animate-up">
        <div className="auth-logo">Collab<span>Docs</span></div>
        <p className="auth-tagline">Sign in to start collaborating</p>

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input type="email" placeholder="you@example.com" value={form.email}
              onChange={e => setForm(f => ({...f, email: e.target.value}))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input type="password" placeholder="••••••••" value={form.password}
              onChange={e => setForm(f => ({...f, password: e.target.value}))} required />
          </div>
          <button className="btn btn-primary btn-lg w-full" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        {/* Demo accounts */}
        <div style={{ marginTop: 20, padding: 14, background: 'var(--bg-3)', borderRadius: 'var(--radius)', fontSize: 12 }}>
          <p style={{ color: 'var(--text-2)', marginBottom: 8, fontWeight: 500 }}>Quick demo login:</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['alice@demo.com', 'bob@demo.com', 'carol@demo.com'].map(e => (
              <button key={e} className="btn btn-ghost btn-sm" onClick={() => fillDemo(e)}>
                {e.split('@')[0]}
              </button>
            ))}
          </div>
        </div>

        <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--text-2)' }}>
          No account? <Link to="/register" style={{ color: 'var(--accent-2)', fontWeight: 500 }}>Create one</Link>
        </p>
      </div>
    </div>
  );
}
