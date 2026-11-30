import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Badge, Cards, Empty, Facts, RequestCard } from '../ui.jsx';

const fmt = (d) => (d ? new Date(d).toLocaleDateString() : '');

export default function Employees() {
  const [status, setStatus] = useState('active');
  const load = useCallback(() => api.employees(status), [status]);
  const { data, error, loading, reload } = useLoad(load);
  const [removing, setRemoving] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const list = data || [];

  async function remove(id) {
    setBusy(true); setErr('');
    try { await api.removeEmployee(id, reason.trim()); setRemoving(null); setReason(''); reload(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <section className="wide">
      <div className="bar">
        <h2>Employees <span className="count">{list.length}</span></h2>
        <div className="row">
          <select value={status} onChange={(e) => { setStatus(e.target.value); setRemoving(null); }}>
            <option value="active">Current employees</option>
            <option value="removed">Removed</option>
          </select>
          <button className="ghost" onClick={reload}>Refresh</button>
        </div>
      </div>
      <p className="hint">People your institution has confirmed. Removing someone stops their season applications; they can ask to rejoin later.</p>
      {(error || err) && <div className="error">{error || err}</div>}
      {loading && !data && <p className="muted">Loading…</p>}
      {data && list.length === 0 && <Empty hint="Employees appear here once you confirm them.">{status === 'active' ? 'No confirmed employees yet.' : 'Nobody has been removed.'}</Empty>}
      <Cards>
        {list.map((e) => (
          <RequestCard key={e.id} name={e.fullName} subtitle={e.designation || 'No job title'}
            badge={<Badge status={status === 'active' ? 'active' : 'removed'}>{status === 'active' ? 'Current' : 'Removed'}</Badge>}
            actions={status === 'active' && removing !== e.id && <button className="danger-outline" onClick={() => { setRemoving(e.id); setReason(''); setErr(''); }}>Remove</button>}>
            <Facts items={[['Employee no.', e.employeeNo || '–'], ['Phone', e.phone], ['NIC', `•••••${e.nicLast4}`],
              [status === 'active' ? 'Confirmed' : 'Removed', status === 'active' ? fmt(e.confirmedAt) : `${fmt(e.removedAt)}${e.removedReason ? ` · ${e.removedReason}` : ''}`]]} />
            {removing === e.id && (
              <div className="req-extra">
                <label>Reason for removing {e.fullName} (shown to the employee)
                  <textarea rows={2} value={reason} onChange={(x) => setReason(x.target.value)} />
                </label>
                <div className="row">
                  <button className="danger" disabled={busy || reason.trim().length < 3} onClick={() => remove(e.id)}>Confirm removal</button>
                  <button className="ghost" disabled={busy} onClick={() => setRemoving(null)}>Cancel</button>
                </div>
              </div>
            )}
          </RequestCard>
        ))}
      </Cards>
    </section>
  );
}
