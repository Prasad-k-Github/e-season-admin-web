import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import DecisionBox from './DecisionBox.jsx';

function IdCard({ staffId }) {
  const [url, setUrl] = useState('');
  const [err, setErr] = useState('');
  if (url) return <a href={url} target="_blank" rel="noreferrer"><img className="idcard" src={url} alt="Institutional ID card" /></a>;
  return (
    <div>
      <button className="ghost" onClick={async () => { setErr(''); try { setUrl(await api.idCardUrl(staffId)); } catch (x) { setErr(x.message); } }}>Show ID card</button>
      {err && <small className="bad-text">{err}</small>}
    </div>
  );
}

const empty = { fullName: '', email: '', password: '', role: 'institution_officer', institutionId: '', stationId: '' };

export default function StaffPage() {
  const staff = useLoad(api.staff);
  const inst = useLoad(api.institutions);
  const stations = useLoad(useCallback(() => api.stations(), []));
  const [f, setF] = useState(empty);
  const [open, setOpen] = useState(null);
  const [pwFor, setPwFor] = useState(null);
  const [tempPw, setTempPw] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function add(e) {
    e.preventDefault(); setErr(''); setMsg('');
    const body = { fullName: f.fullName.trim(), email: f.email.trim(), password: f.password, role: f.role };
    if (f.role === 'institution_officer') body.institutionId = f.institutionId;
    if (f.role === 'station_staff' && f.stationId) body.stationId = f.stationId;
    try { await api.createStaff(body); setMsg(`Account created for ${body.email}.`); setF(empty); staff.reload(); }
    catch (x) { setErr(x.message); }
  }

  const pending = (staff.data || []).filter((s) => s.approvalStatus === 'pending');
  const instName = (id) => (inst.data || []).find((i) => i.id === id)?.name || '';
  const stList = Array.isArray(stations.data) ? stations.data : (stations.data?.stations || []);

  return (
    <section className="wide">
      {pending.length > 0 && (
        <>
          <h2>Officer registrations waiting for approval <span className="count">{pending.length}</span></h2>
          {pending.map((p) => (
            <div className="card app" key={p.id}>
              <div className="app-head">
                <div><strong>{p.fullName}</strong><small>{p.email}</small></div>
                <div className="right"><strong>{p.institution || instName(p.institutionId)}</strong><small>{new Date(p.createdAt).toLocaleString()}</small></div>
              </div>
              <dl>
                <dt>Job title</dt><dd>{p.designation || '–'}</dd>
                <dt>ID number</dt><dd>{p.employeeNo || '–'}</dd>
                <dt>Phone</dt><dd>{p.phone || '–'}</dd>
              </dl>
              {p.hasIdCard && <IdCard staffId={p.id} />}
              {open === p.id ? (
                <DecisionBox approveLabel="Approve officer" onDecide={async (d, r) => { await api.officerDecision(p.id, d, r); setOpen(null); staff.reload(); }} />
              ) : <button className="ghost" onClick={() => setOpen(p.id)}>Review</button>}
            </div>
          ))}
        </>
      )}
      <h2>Staff accounts</h2>
      <form className="card grid" onSubmit={add}>
        <label>Full name<input value={f.fullName} onChange={set('fullName')} required minLength={3} /></label>
        <label>E-mail<input type="email" value={f.email} onChange={set('email')} required /></label>
        <label>Temporary password<input type="password" value={f.password} onChange={set('password')} required minLength={8} /></label>
        <label>Role
          <select value={f.role} onChange={set('role')}>
            <option value="institution_officer">Institution officer</option>
            <option value="station_staff">Station staff</option>
            <option value="admin">Administrator</option>
          </select>
        </label>
        {f.role === 'institution_officer' && (
          <label>Institution
            <select value={f.institutionId} onChange={set('institutionId')} required>
              <option value="">Select…</option>
              {(inst.data || []).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>
        )}
        {f.role === 'station_staff' && (
          <label>Station (optional)
            <select value={f.stationId} onChange={set('stationId')}>
              <option value="">None</option>
              {stList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        <div className="full"><button className="primary">Create account</button></div>
      </form>
      {msg && <div className="ok">{msg}</div>}
      {(err || staff.error) && <div className="error">{err || staff.error}</div>}
      <table>
        <thead><tr><th>Name</th><th>E-mail</th><th>Role</th><th>Institution</th><th>Status</th><th /></tr></thead>
        <tbody>{(staff.data || []).map((s) => (
          <React.Fragment key={s.id}>
          <tr><td>{s.fullName}</td><td>{s.email}</td><td>{s.role}</td><td>{instName(s.institutionId)}</td><td>{s.approvalStatus === 'pending' ? 'Waiting for approval' : s.approvalStatus === 'rejected' ? 'Rejected' : s.isActive ? 'Active' : 'Disabled'}</td>
            <td>{s.approvalStatus === 'approved' && (
              <button className={s.isActive ? 'danger-outline' : 'ghost'} onClick={async () => {
                setErr('');
                try { await api.setStaffActive(s.id, !s.isActive); staff.reload(); } catch (x) { setErr(x.message); }
              }}>{s.isActive ? 'Disable' : 'Enable'}</button>
            )}
            {s.approvalStatus === 'approved' && (
              <button className="ghost" onClick={() => { setPwFor(pwFor === s.id ? null : s.id); setTempPw(''); setErr(''); setMsg(''); }}>Set password</button>
            )}</td></tr>
          {pwFor === s.id && (
            <tr><td colSpan={6}>
              <label>Temporary password for {s.fullName} (8+ characters). Tell them to change it in "My account".
                <input type="text" value={tempPw} onChange={(e) => setTempPw(e.target.value)} autoComplete="off" />
              </label>
              <div className="row">
                <button className="primary" disabled={tempPw.length < 8} onClick={async () => {
                  setErr('');
                  try { await api.setStaffPassword(s.id, tempPw); setMsg(`Temporary password set for ${s.email}.`); setPwFor(null); setTempPw(''); }
                  catch (x) { setErr(x.message); }
                }}>Save password</button>
                <button className="ghost" onClick={() => setPwFor(null)}>Cancel</button>
              </div>
            </td></tr>
          )}
          </React.Fragment>
        ))}</tbody>
      </table>
    </section>
  );
}
