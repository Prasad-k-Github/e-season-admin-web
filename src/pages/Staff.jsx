import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import DecisionBox from './DecisionBox.jsx';
import { Badge, Cards, Empty, Facts, RequestCard, ago } from '../ui.jsx';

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

const GROUPS = [['institution_officer', 'Institution officers'], ['admin', 'Administrators'], ['station_staff', 'Station staff']];
const ROLE = { admin: 'Administrator', institution_officer: 'Institution officer', station_staff: 'Station staff' };
const empty = { fullName: '', email: '', password: '', role: 'institution_officer', institutionId: '', stationId: '' };

export default function StaffPage() {
  const staff = useLoad(api.staff);
  const inst = useLoad(api.institutions);
  const stations = useLoad(useCallback(() => api.stations(), []));
  const [f, setF] = useState(empty);
  const [group, setGroup] = useState('institution_officer');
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
    if (f.role === 'station_staff') body.stationId = f.stationId;
    try { await api.createStaff(body); setMsg(`Account created for ${body.email}.`); setF(empty); staff.reload(); }
    catch (x) { setErr(x.message); }
  }

  const all = staff.data || [];
  const countOf = (role) => all.filter((s) => s.role === role && (s.approvalStatus !== 'pending')).length;
  const pending = group === 'institution_officer' ? all.filter((s) => s.approvalStatus === 'pending') : [];
  const others = all.filter((s) => s.role === group && s.approvalStatus !== 'pending');
  const pendingAll = all.filter((s) => s.approvalStatus === 'pending').length;
  const pick = (role) => { setGroup(role); setF((x) => ({ ...x, role })); setOpen(null); setPwFor(null); setMsg(''); setErr(''); };
  const instName = (id) => (inst.data || []).find((i) => i.id === id)?.name || '';
  const stList = Array.isArray(stations.data) ? stations.data : (stations.data?.stations || []);

  return (
    <section className="wide full-width">
      <div className="seg" role="tablist" aria-label="Kind of account">
        {GROUPS.map(([role, label]) => (
          <button key={role} role="tab" aria-selected={group === role} className={group === role ? 'seg-btn on' : 'seg-btn'} onClick={() => pick(role)}>
            {label}<span className="chip-n">{countOf(role)}</span>
            {role === 'institution_officer' && pendingAll > 0 && <span className="dot-new" title="Sign-ups waiting" />}
          </button>
        ))}
      </div>
      {pending.length > 0 && (
        <>
          <h2>Officer registrations waiting for approval <span className="count">{pending.length}</span></h2>
          <Cards>
            {pending.map((p) => (
              <RequestCard key={p.id} name={p.fullName} subtitle={p.email} tone="urgent" time={ago(p.createdAt)}
                tag={<Badge tone="wait">Officer sign-up</Badge>}
                actions={open === p.id
                  ? <DecisionBox approveLabel="Approve officer" onDecide={async (d, r) => { await api.officerDecision(p.id, d, r); setOpen(null); staff.reload(); }} />
                  : <button className="primary" onClick={() => setOpen(p.id)}>Review</button>}>
                <Facts items={[['Institution', p.institution || instName(p.institutionId)], ['Job title', p.designation || '–'],
                  ['ID number', p.employeeNo || '–'], ['Phone', p.phone || '–']]} />
                {p.hasIdCard && <IdCard staffId={p.id} />}
              </RequestCard>
            ))}
          </Cards>
        </>
      )}
      <h2>{GROUPS.find(([r]) => r === group)[1]} <span className="count">{others.length}</span></h2>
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
          <label>Station (where they check tickets)
            <select value={f.stationId} onChange={set('stationId')} required>
              <option value="">Select…</option>
              {stList.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        )}
        <div className="full"><button className="primary">Create account</button></div>
      </form>
      {msg && <div className="ok">{msg}</div>}
      {(err || staff.error) && <div className="error">{err || staff.error}</div>}
      <Cards>
        {others.map((s) => (
          <RequestCard key={s.id} name={s.fullName} subtitle={s.email}
            badge={s.approvalStatus === 'rejected' ? <Badge status="rejected">Rejected</Badge> : <Badge status={s.isActive ? 'active' : 'disabled'}>{s.isActive ? 'Active' : 'Disabled'}</Badge>}
            actions={s.approvalStatus === 'approved' && (
              <>
                <button className={s.isActive ? 'danger-outline' : 'ghost'} onClick={async () => {
                  setErr('');
                  try { await api.setStaffActive(s.id, !s.isActive); staff.reload(); } catch (x) { setErr(x.message); }
                }}>{s.isActive ? 'Disable' : 'Enable'}</button>
                <button className="ghost" onClick={() => { setPwFor(pwFor === s.id ? null : s.id); setTempPw(''); setErr(''); setMsg(''); }}>Set password</button>
              </>
            )}>
            <Facts items={[['Role', ROLE[s.role] || s.role], ['Institution', instName(s.institutionId)], ['Job title', s.designation], ['Phone', s.phone],
              ['Reason', s.approvalStatus === 'rejected' ? s.rejectionReason : undefined]]} />
            {pwFor === s.id && (
              <div className="req-extra">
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
              </div>
            )}
          </RequestCard>
        ))}
      </Cards>
      {staff.data && others.length === 0 && <Empty hint="Use the form above to create one.">{`No ${GROUPS.find(([r]) => r === group)[1].toLowerCase()} yet.`}</Empty>}
    </section>
  );
}
