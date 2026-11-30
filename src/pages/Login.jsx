import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const COPY = {
  admin: ['Run the whole season ticket system.', 'Check identities, manage institutions, staff and fares, and see everything that needs attention.'],
  institution: ['Confirm your institution\'s employees.', 'Approve new employees and job changes, and keep your staff list up to date.'],
};

/** Login | Sign Up switch, same idea as the passenger app. Only the institution page has sign-up. */
function Tabs({ tab, onChange }) {
  return (
    <div className="auth-tabs" role="tablist" aria-label="Sign in or sign up">
      {[['login', 'Login'], ['signup', 'Sign Up']].map(([k, label]) => (
        <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => onChange(k)}>{label}</button>
      ))}
    </div>
  );
}

function AuthShell({ children, portal = 'admin' }) {
  return (
    <div className="auth">
      <div className="auth-hero">
        <div className="brand"><img src="/train_logo.png" alt="" />E-Season <span>{portal === 'admin' ? 'Admin' : 'Institutions'}</span></div>
        <h1>{COPY[portal][0]}</h1>
        <p>{COPY[portal][1]}</p>
      </div>
      <div className="auth-panel"><div className="auth-stack">{children}</div></div>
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

export default function Login({ onLogin, portal = 'admin', onSwitch }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('login');
  const [forgot, setForgot] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const session = await api.login(email, password);
      const role = session.staff.role;
      if (role === 'station_staff') throw new Error('Station staff sign in with the station app, not on this website.');
      if (portal === 'admin' && role !== 'admin') throw new Error('This is the administrator sign-in. Institution officers sign in on the institution page.');
      if (portal === 'institution' && role !== 'institution_officer') throw new Error('This is the institution sign-in. Administrators sign in on the administrator page.');
      onLogin(session);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (forgot) return <AuthShell portal={portal}><ForgotPassword initialEmail={email} onBack={() => setForgot(false)} /></AuthShell>;
  if (tab === 'signup' && portal === 'institution') {
    return <AuthShell portal={portal}><Tabs tab={tab} onChange={setTab} /><RegisterOfficer onBack={() => setTab('login')} /></AuthShell>;
  }

  const isAdmin = portal === 'admin';
  return (
    <AuthShell portal={portal}>
      {!isAdmin && <Tabs tab={tab} onChange={setTab} />}
      <form className="auth-card" onSubmit={submit}>
        <h1>{isAdmin ? 'Administrator sign-in' : 'Institution sign-in'}</h1>
        <p className="muted">{isAdmin ? 'For E-Season administrators.' : 'For officers of a government institution.'}</p>
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <div className="error">{error}</div>}
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="muted switch"><button type="button" className="link" onClick={() => setForgot(true)}>Forgot password?</button></p>
        <p className="muted switch">{isAdmin ? 'Institution officer?' : 'Administrator?'} <button type="button" className="link" onClick={() => onSwitch(isAdmin ? 'institution' : 'admin')}>{isAdmin ? 'Go to institution sign-in' : 'Go to administrator sign-in'}</button></p>
      </form>
    </AuthShell>
  );
}
