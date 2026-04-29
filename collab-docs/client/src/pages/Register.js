import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const { register } = useAuth();
  const nav = useNavigate();

  const onSubmit = async e => {
    e.preventDefault();
    if (form.password.length < 6) return toast.error('Password must be 6+ chars');
    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      toast.success('Account created!');
      nav('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    }
    setBusy(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-card animate-up">
        <div className="auth-logo">Collab<span>Docs</span></div>
        <p className="auth-tagline">Create your free account</p>

        <form onSubmit={onSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input placeholder="Jane Doe" value={form.name}
              onChange={e => setForm(f => ({...f, name: e.target.value}))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input type="email" placeholder="you@example.com" value={form.email}
              onChange={e => setForm(f => ({...f, email: e.target.value}))} required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input type="password" placeholder="Min. 6 characters" value={form.password}
              onChange={e => setForm(f => ({...f, password: e.target.value}))} required />
          </div>
          <button className="btn btn-primary btn-lg w-full" type="submit" disabled={busy}>
            {busy ? 'Creating…' : 'Create Account'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 20, fontSize: 13, color: 'var(--text-2)' }}>
          Already have an account? <Link to="/login" style={{ color: 'var(--accent-2)', fontWeight: 500 }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
