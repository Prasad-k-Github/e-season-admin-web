import React, { useState } from 'react';
import { api, session } from '../api.js';
import useLoad from './useLoad.js';

export default function Account({ onRenamed }) {
  const { data, error, loading, reload } = useLoad(api.me);
  const [f, setF] = useState({ fullName: '', email: '', currentPassword: '', newPassword: '', confirm: '', designation: '', phone: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function save(e) {
    e.preventDefault(); setMsg(''); setErr('');
    if (f.newPassword && f.newPassword !== f.confirm) return setErr('The two new passwords are not the same.');
    const body = {};
    if (f.fullName.trim() && f.fullName.trim() !== data.fullName) body.fullName = f.fullName.trim();
    if (f.email.trim() && f.email.trim().toLowerCase() !== data.email) body.email = f.email.trim();
    if (f.newPassword) body.newPassword = f.newPassword;
    if (f.designation.trim()) body.designation = f.designation.trim();
    if (f.phone.trim()) body.phone = f.phone.trim();
    if (body.email || body.newPassword) body.currentPassword = f.currentPassword;
    if (!Object.keys(body).length) return setErr('Nothing to update.');
    setBusy(true);
    try {
      const me = await api.updateMe(body);
      const s = session.get();
      if (s) { session.set({ ...s, staff: { ...s.staff, fullName: me.fullName } }); if (onRenamed) onRenamed(); }
      setF({ fullName: '', email: '', currentPassword: '', newPassword: '', confirm: '', designation: '', phone: '' });
      setMsg('Your account was updated.');
      reload();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }

  if (error) return <div className="error">{error}</div>;
  if (loading && !data) return <p className="muted">Loading…</p>;
  if (!data) return null;

  return (
    <section className="wide">
      <h2>My account</h2>
      <div className="card">
        <dl>
          <dt>Name</dt><dd>{data.fullName}</dd>
          <dt>E-mail</dt><dd>{data.email}</dd>
          <dt>Role</dt><dd>{data.role}</dd>
          {data.institution && (<><dt>Institution</dt><dd>{data.institution.name}</dd></>)}
          {data.role === 'institution_officer' && (<><dt>Job title</dt><dd>{data.designation || '–'}</dd><dt>ID number</dt><dd>{data.employeeNo || '–'}</dd><dt>Phone</dt><dd>{data.phone || '–'}</dd></>)}
        </dl>
        <p className="hint">Your role and institution can only be changed by an administrator.</p>
      </div>
      <form className="card grid" onSubmit={save}>
        <label>New full name<input value={f.fullName} onChange={set('fullName')} placeholder={data.fullName} minLength={3} /></label>
        <label>New e-mail<input type="email" value={f.email} onChange={set('email')} placeholder={data.email} /></label>
        <label>New password (8+ characters)<input type="password" value={f.newPassword} onChange={set('newPassword')} minLength={8} autoComplete="new-password" /></label>
        <label>Confirm new password<input type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></label>
        {data.role === 'institution_officer' && (<>
          <label>New job title<input value={f.designation} onChange={set('designation')} placeholder={data.designation || ''} minLength={2} /></label>
          <label>New mobile number<input type="tel" value={f.phone} onChange={set('phone')} placeholder={data.phone || ''} /></label>
        </>)}
        <label className="full">Current password (needed to change the e-mail or password)
          <input type="password" value={f.currentPassword} onChange={set('currentPassword')} autoComplete="current-password" />
        </label>
        {err && <div className="error full">{err}</div>}
        {msg && <div className="ok full">{msg}</div>}
        <div className="full"><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button></div>
      </form>
    </section>
  );
}
