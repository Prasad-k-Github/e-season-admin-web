import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

function RegisterOfficer({ onBack }) {
  const [institutions, setInstitutions] = useState([]);
  const [f, setF] = useState({ fullName: '', email: '', password: '', confirm: '', institutionId: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => { api.publicInstitutions().then(setInstitutions).catch((e) => setError(e.message)); }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (f.password !== f.confirm) return setError('The two passwords are not the same.');
    setBusy(true);
    try {
      await api.registerOfficer({ fullName: f.fullName.trim(), email: f.email.trim(), password: f.password, institutionId: f.institutionId });
      setDone(true);
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div className="card">
        <img className="logo" src="/train_logo.png" alt="" />
        <h1>Registration sent</h1>
        <p className="muted">An administrator has to approve your account before you can sign in. Try signing in again later.</p>
        <button className="primary" onClick={onBack}>Back to sign in</button>
      </div>
    );
  }
  return (
    <form className="card" onSubmit={submit}>
      <img className="logo" src="/train_logo.png" alt="" />
      <h1>Officer <span>registration</span></h1>
      <p className="muted">For officers of an institution. An administrator approves new accounts.</p>
      <label>Full name<input value={f.fullName} onChange={set('fullName')} required minLength={3} autoFocus /></label>
      <label>E-mail<input type="email" value={f.email} onChange={set('email')} required /></label>
      <label>Institution
        <select value={f.institutionId} onChange={set('institutionId')} required>
          <option value="">Select…</option>
          {institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
      </label>
      <label>Password (8+ characters)<input type="password" value={f.password} onChange={set('password')} required minLength={8} /></label>
      <label>Confirm password<input type="password" value={f.confirm} onChange={set('confirm')} required minLength={8} /></label>
      {error && <div className="error">{error}</div>}
      <div className="row">
        <button className="primary" disabled={busy}>{busy ? 'Sending…' : 'Register'}</button>
        <button type="button" className="ghost" onClick={onBack}>Back</button>
      </div>
    </form>
  );
}

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [registering, setRegistering] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try { onLogin(await api.login(email, password)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (registering) return <div className="login"><RegisterOfficer onBack={() => setRegistering(false)} /></div>;

  return (
    <div className="login">
      <form className="card" onSubmit={submit}>
        <img className="logo" src="/train_logo.png" alt="" />
        <h1>E-Season <span>Admin</span></h1>
        <p className="muted">Sign in with your staff account.</p>
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <div className="error">{error}</div>}
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="muted switch">Institution officer without an account? <button type="button" className="link" onClick={() => setRegistering(true)}>Register here</button></p>
      </form>
    </div>
  );
}
