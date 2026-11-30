import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Badge, Cards, Empty, Facts, RequestCard } from '../ui.jsx';

const STATUS = {
  pending_institution_approval: 'Waiting for institution', pending_verification: 'Waiting for identity check',
  verified: 'Verified', rejected: 'Rejected',
};

/** Everything the admin can do to one passenger, shown under the card. */
function Tools({ p, onChanged }) {
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState(p.phone || '');
  const [email, setEmail] = useState(p.email || '');
  const [pw, setPw] = useState('');
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  async function run(fn, done) {
    setErr(''); setMsg('');
    try { await fn(); setMsg(done); onChanged(); } catch (x) { setErr(x.message); }
  }
  if (!open) return <button className="link" onClick={() => setOpen(true)}>Manage account</button>;
  return (
    <div className="tools">
      <label>Phone<input value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      <label>E-mail<input value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <button onClick={() => run(() => api.updatePassengerContact(p.id, { phone: phone !== p.phone ? phone : undefined, email: email && email !== p.email ? email : undefined }), 'Contact details saved.')}>Save contact details</button>
      <label>Temporary password<input type="text" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="At least 8 characters" /></label>
      <button onClick={() => run(async () => { await api.setPassengerPassword(p.id, pw); setPw(''); }, 'Password changed. Tell the passenger.')}>Set password</button>
      {!p.isDisabled && <label>Reason for switching off<input value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
      <button className={p.isDisabled ? 'primary' : 'danger'}
        onClick={() => run(() => api.setPassengerDisabled(p.id, !p.isDisabled, reason), p.isDisabled ? 'Account switched on.' : 'Account switched off.')}>
        {p.isDisabled ? 'Switch account on' : 'Switch account off'}
      </button>
      {msg && <div className="ok">{msg}</div>}
      {err && <div className="error">{err}</div>}
    </div>
  );
}

/** Admin: find any passenger by name, phone, e-mail or the last 4 digits of the NIC. */
export default function Passengers() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [applied, setApplied] = useState({ q: '', status: '' });
  const load = useCallback(() => api.passengers(applied.q, applied.status), [applied]);
  const { data, error, loading } = useLoad(load);
  const list = data || [];
  const reload = () => setApplied((a) => ({ ...a }));

  return (
    <section className="wide">
      <h2>Passengers <span className="count">{list.length}</span></h2>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); setApplied({ q: q.trim(), status }); }}>
        <input type="text" placeholder="Name, phone, e-mail or last 4 digits of NIC" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} onChange={(e) => { setStatus(e.target.value); setApplied({ q: q.trim(), status: e.target.value }); }}>
          <option value="">Any status</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="primary">Search</button>
      </form>
      {error && <div className="error">{error}</div>}
      {loading && !data && <p className="muted">Loading…</p>}
      {data && list.length === 0 && <Empty hint="Try a different name, phone number or status.">No passengers found.</Empty>}
      <Cards>
        {list.map((p) => (
          <RequestCard key={p.id} name={p.fullName} subtitle={p.passengerType}
            badge={p.isDisabled ? <Badge status="disabled">Switched off</Badge> : <Badge status={p.verificationStatus}>{STATUS[p.verificationStatus] || p.verificationStatus}</Badge>}
            time={`Registered ${new Date(p.createdAt).toLocaleDateString()}`}>
            <Facts items={[['Phone', p.phone], ['E-mail', p.email || '–'], ['NIC', `•••••${p.nicLast4}`],
              ['Institution', p.institution ? <>{p.institution}{p.employmentStatus === 'removed' && <small>removed by institution</small>}</> : undefined]]} />
            <Tools p={p} onChanged={reload} />
          </RequestCard>
        ))}
      </Cards>
    </section>
  );
}
