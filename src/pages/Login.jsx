import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

const COPY = {
  admin: ['Run the whole season ticket system.', 'Check identities, manage institutions, staff and fares, and see everything that needs attention.'],
  institution: ['Confirm your institution\'s employees.', 'Approve new employees and job changes, and keep your staff list up to date.'],
};

/** Admin | Institution switch at the top of every sign-in view. */
function Tabs({ portal, onChange }) {
  return (
    <div className="auth-tabs" role="tablist" aria-label="Sign in as">
      {[['admin', 'Admin'], ['institution', 'Institution']].map(([k, label]) => (
        <button key={k} type="button" role="tab" aria-selected={portal === k} className={portal === k ? 'on' : ''} onClick={() => onChange(k)}>{label}</button>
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

const STEPS = [['details', 'Your details'], ['email', 'Verify e-mail'], ['idcard', 'ID card'], ['password', 'Password']];

function Stepper({ step }) {
  const at = STEPS.findIndex(([k]) => k === step);
  return (
    <ol className="stepper" aria-label={`Step ${at + 1} of ${STEPS.length}`}>
      {STEPS.map(([k, label], i) => (
        <li key={k} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="dot">{i < at ? '✓' : i + 1}</span><span className="lbl">{label}</span>
        </li>
      ))}
    </ol>
  );
}

/** Officer sign-up in four short steps: details, e-mail check, ID card photo, password. */
function RegisterOfficer({ onBack }) {
  const [institutions, setInstitutions] = useState([]);
  const [f, setF] = useState({ fullName: '', institutionId: '', designation: '', employeeNo: '', phone: '', email: '', code: '', password: '', confirm: '' });
  const [idCard, setIdCard] = useState(null);
  const [step, setStep] = useState('details'); // details -> email -> idcard -> password -> done
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const go = (next) => { setError(''); setStep(next); };

  useEffect(() => { api.publicInstitutions().then(setInstitutions).catch((e) => setError(e.message)); }, []);

  async function sendCode() {
    setError(''); setBusy(true);
    try { const r = await api.officerEmailCode(f.email.trim()); setDevCode(r.devCode || ''); setSent(true); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  async function verify(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try { await api.officerVerifyEmail(f.email.trim(), f.code.trim()); go('idcard'); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  function pickCard(e) {
    const file = e.target.files?.[0] || null;
    if (file && !['image/jpeg', 'image/png'].includes(file.type)) { setIdCard(null); return setError('Choose a JPEG or PNG photo.'); }
    setError(''); setIdCard(file);
  }
  async function submit(e) {
    e.preventDefault(); setError('');
    if (f.password !== f.confirm) return setError('The two passwords are not the same.');
    setBusy(true);
    try {
      const form = new FormData();
      for (const [k, v] of Object.entries({ fullName: f.fullName.trim(), email: f.email.trim(), password: f.password, institutionId: f.institutionId,
        designation: f.designation.trim(), employeeNo: f.employeeNo.trim(), phone: f.phone.trim(), code: f.code.trim() })) form.append(k, v);
      form.append('idCard', idCard);
      await api.registerOfficer(form);
      setStep('done');
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  if (step === 'done') {
    return (
      <div className="auth-card">
        <h1>Registration sent</h1>
        <p className="muted">Your e-mail is verified. An administrator will check your ID card and approve your account before you can sign in. Try signing in again later.</p>
        <button className="primary" onClick={onBack}>Back to sign in</button>
      </div>
    );
  }

  const errorBox = error && <div className="error">{error}</div>;

  if (step === 'email') {
    return (
      <form className="auth-card" onSubmit={verify}>
        <Stepper step={step} />
        <h1>Verify your e-mail</h1>
        <p className="muted">We send a 6-digit code to this address. It works for 10 minutes.</p>
        <label>E-mail<input type="email" value={f.email} onChange={(e) => { setF({ ...f, email: e.target.value, code: '' }); setSent(false); }} required autoFocus /></label>
        <button type="button" className="ghost" disabled={busy || !f.email.includes('@')} onClick={sendCode}>{sent ? 'Send the code again' : 'Send verification code'}</button>
        {sent && (
          <>
            {devCode && <div className="ok">Demo mode: your code is {devCode}</div>}
            <label>Verification code<input inputMode="numeric" maxLength={6} value={f.code} onChange={set('code')} required /></label>
          </>
        )}
        {errorBox}
        <div className="row">
          <button className="primary" disabled={busy || !sent}>{busy ? 'Checking…' : 'Verify and continue'}</button>
          <button type="button" className="ghost" onClick={() => go('details')}>Back</button>
        </div>
      </form>
    );
  }
  if (step === 'idcard') {
    return (
      <form className="auth-card" onSubmit={(e) => { e.preventDefault(); if (!idCard) return setError('Upload a photo of your institutional ID card.'); go('password'); }}>
        <Stepper step={step} />
        <h1>Your ID card</h1>
        <p className="muted">Upload a clear photo of your institutional ID card. Only administrators see it, and it is deleted once your registration is decided.</p>
        <label>Photo of your institutional ID card
          <input type="file" accept="image/jpeg,image/png" onChange={pickCard} />
        </label>
        {idCard && <small className="file-ok">Selected: {idCard.name}</small>}
        {errorBox}
        <div className="row">
          <button className="primary">Continue</button>
          <button type="button" className="ghost" onClick={() => go('email')}>Back</button>
        </div>
      </form>
    );
  }
  if (step === 'password') {
    return (
      <form className="auth-card" onSubmit={submit}>
        <Stepper step={step} />
        <h1>Choose a password</h1>
        <p className="muted">You will use it with {f.email} to sign in once an administrator approves your account.</p>
        <label>Password (8+ characters)<input type="password" value={f.password} onChange={set('password')} required minLength={8} autoComplete="new-password" autoFocus /></label>
        <label>Confirm password<input type="password" value={f.confirm} onChange={set('confirm')} required minLength={8} autoComplete="new-password" /></label>
        {errorBox}
        <div className="row">
          <button className="primary" disabled={busy}>{busy ? 'Registering…' : 'Register'}</button>
          <button type="button" className="ghost" onClick={() => go('idcard')}>Back</button>
        </div>
      </form>
    );
  }
  return (
    <form className="auth-card" onSubmit={(e) => { e.preventDefault(); go('email'); }}>
      <Stepper step={step} />
      <h1>Officer registration</h1>
      <p className="muted">For officers of an institution. An administrator approves new accounts.</p>
      <label>Full name<input value={f.fullName} onChange={set('fullName')} required minLength={3} autoFocus /></label>
      <label>Institution
        <select value={f.institutionId} onChange={set('institutionId')} required>
          <option value="">Select…</option>
          {institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
        </select>
      </label>
      <label>Job title<input value={f.designation} onChange={set('designation')} required minLength={2} placeholder="e.g. Establishment Officer" /></label>
      <label>Institutional ID number<input value={f.employeeNo} onChange={set('employeeNo')} required /></label>
      <label>Mobile number<input type="tel" value={f.phone} onChange={set('phone')} required placeholder="07XXXXXXXX" /></label>
      {errorBox}
      <div className="row">
        <button className="primary">Continue</button>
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
  const [registering, setRegistering] = useState(false);
  const [forgot, setForgot] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      const session = await api.login(email, password);
      const role = session.staff.role;
      if (role === 'station_staff') throw new Error('Station staff sign in with the station app, not on this website.');
      if (portal === 'admin' && role !== 'admin') throw new Error('This is the Admin tab. Institution officers sign in on the Institution tab.');
      if (portal === 'institution' && role !== 'institution_officer') throw new Error('This is the Institution tab. Administrators sign in on the Admin tab.');
      onLogin(session);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  if (forgot) return <AuthShell portal={portal}><Tabs portal={portal} onChange={onSwitch} /><ForgotPassword initialEmail={email} onBack={() => setForgot(false)} /></AuthShell>;
  if (registering && portal === 'institution') {
    return <AuthShell portal={portal}><Tabs portal={portal} onChange={onSwitch} /><RegisterOfficer onBack={() => setRegistering(false)} /></AuthShell>;
  }

  const isAdmin = portal === 'admin';
  return (
    <AuthShell portal={portal}>
      <Tabs portal={portal} onChange={onSwitch} />
      <form className="auth-card" onSubmit={submit}>
        <h1>{isAdmin ? 'Admin sign-in' : 'Institution sign-in'}</h1>
        <p className="muted">{isAdmin ? 'For E-Season administrators.' : 'For officers of a government institution.'}</p>
        <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {error && <div className="error">{error}</div>}
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="muted switch"><button type="button" className="link" onClick={() => setForgot(true)}>Forgot password?</button></p>
        {!isAdmin && <p className="muted switch">Institution officer without an account? <button type="button" className="link" onClick={() => setRegistering(true)}>Register here</button></p>}
      </form>
    </AuthShell>
  );
}
