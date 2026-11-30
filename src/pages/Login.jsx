import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

function AuthShell({ children }) {
  return (
    <div className="auth">
      <div className="auth-hero">
        <div className="brand"><img src="/train_logo.png" alt="" />E-Season <span>Admin</span></div>
        <h1>Season tickets, checked and approved in one place.</h1>
        <p>Verify passengers, confirm employees and keep fares up to date for Sri Lanka Railways.</p>
      </div>
      <div className="auth-panel">{children}</div>
    </div>
  );
}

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
      <div className="auth-card">
        <h1>Registration sent</h1>
        <p className="muted">An administrator has to approve your account before you can sign in. Try signing in again later.</p>
        <button className="primary" onClick={onBack}>Back to sign in</button>
      </div>
    );
  }
  return (
    <form className="auth-card" onSubmit={submit}>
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

function ForgotPassword({ onBack, initialEmail }) {
  const [step, setStep] = useState('ask'); // ask -> reset -> done
  const [email, setEmail] = useState(initialEmail || '');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [devCode, setDevCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function ask(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try { const r = await api.forgotPassword(email.trim()); setDevCode(r.devCode || ''); setStep('reset'); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function reset(e) {
    e.preventDefault(); setError('');
    if (pw !== pw2) return setError('The two passwords are not the same.');
    setBusy(true);
    try { await api.resetPassword(email.trim(), code.trim(), pw); setStep('done'); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (step === 'done') {
    return (
      <div className="auth-card">
        <h1>Password changed</h1>
        <p className="muted">You can now sign in with your new password.</p>
        <button className="primary" onClick={onBack}>Back to sign in</button>
      </div>
    );
  }
  if (step === 'reset') {
    return (
      <form className="auth-card" onSubmit={reset}>
        <h1>Choose a <span>new password</span></h1>
        <p className="muted">If an account exists for {email}, a 6-digit code was e-mailed to it. The code works for 10 minutes.</p>
        {devCode && <div className="ok">Demo mode: your code is {devCode}</div>}
        <label>Code<input inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required autoFocus /></label>
        <label>New password (8+ characters)<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={8} autoComplete="new-password" /></label>
        <label>Confirm new password<input type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} required minLength={8} autoComplete="new-password" /></label>
        {error && <div className="error">{error}</div>}
        <div className="row">
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
          <button type="button" className="ghost" onClick={() => setStep('ask')}>Back</button>
        </div>
      </form>
    );
  }
  return (
    <form className="auth-card" onSubmit={ask}>
      <h1>Forgot <span>password</span></h1>
      <p className="muted">Enter your staff e-mail. We send a 6-digit code to it.</p>
      <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
      {error && <div className="error">{error}</div>}
      <div className="row">
        <button className="primary" disabled={busy}>{busy ? 'Sending…' : 'Send code'}</button>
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
  const [forgot, setForgot] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try { onLogin(await api.login(email, password)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (forgot) return <AuthShell><ForgotPassword initialEmail={email} onBack={() => setForgot(false)} /></AuthShell>;
  if (registering) return <AuthShell><RegisterOfficer onBack={() => setRegistering(false)} /></AuthShell>;

  return (
    <AuthShell>
      <form className="auth-card" onSubmit={submit}>
        <h1>Sign in</h1>
        <p className="muted">Sign in with your staff account.</p>
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <div className="error">{error}</div>}
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="muted switch"><button type="button" className="link" onClick={() => setForgot(true)}>Forgot password?</button></p>
        <p className="muted switch">Institution officer without an account? <button type="button" className="link" onClick={() => setRegistering(true)}>Register here</button></p>
      </form>
    </AuthShell>
  );
}
