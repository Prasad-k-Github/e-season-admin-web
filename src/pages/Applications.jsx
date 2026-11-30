import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';

const STATUS = {
  approved_awaiting_payment: 'Awaiting payment', paid: 'Paid', rejected: 'Rejected', cancelled: 'Cancelled',
  pending_institution_approval: 'Awaiting payment', draft: 'Draft',
};
const fmt = (d) => (d ? new Date(d).toLocaleDateString() : '');

/** Admin: every season application. Applications that are not paid yet can be stopped with a reason. */
export default function Applications() {
  const [status, setStatus] = useState('');
  const load = useCallback(() => api.applications(status), [status]);
  const { data, error, loading, reload } = useLoad(load);
  const [stopping, setStopping] = useState(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const list = data || [];

  async function stop(id) {
    setBusy(true); setErr('');
    try { await api.rejectApplication(id, reason.trim()); setStopping(null); setReason(''); reload(); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <section className="wide">
      <div className="bar">
        <h2>Season applications <span className="count">{list.length}</span></h2>
        <div className="row">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            <option value="approved_awaiting_payment">Awaiting payment</option>
            <option value="paid">Paid</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button className="ghost" onClick={reload}>Refresh</button>
        </div>
      </div>
      <p className="hint">Latest 200. Government employees are confirmed by their institution, so their applications need no officer approval.</p>
      {(error || err) && <div className="error">{error || err}</div>}
      {loading && !data && <p className="muted">Loading…</p>}
      {data && list.length === 0 && <p className="muted">No applications.</p>}
      {list.length > 0 && (
        <table>
          <thead><tr><th>Passenger</th><th>Route</th><th>Class</th><th>Period</th><th>Starts</th><th>Fare</th><th>Status</th><th /></tr></thead>
          <tbody>{list.map((a) => (
            <React.Fragment key={a.id}>
              <tr>
                <td>{a.holderName}<small>{a.passengerType}{a.institution ? ` · ${a.institution}` : ''}</small></td>
                <td>{a.fromStation} → {a.toStation}</td><td>{a.ticketClass}</td>
                <td>{a.period}{a.durationMonths ? ` × ${a.durationMonths}` : ''}</td>
                <td>{fmt(a.startDate)}</td><td>LKR {a.fareLkr.toLocaleString()}</td>
                <td>{STATUS[a.status] || a.status}{a.rejectionReason ? <small>{a.rejectionReason}</small> : null}</td>
                <td>{(a.status === 'approved_awaiting_payment' || a.status === 'pending_institution_approval') &&
                  <button className="danger-outline" onClick={() => { setStopping(a.id); setReason(''); setErr(''); }}>Reject</button>}</td>
              </tr>
              {stopping === a.id && (
                <tr><td colSpan={8}>
                  <label>Reason (shown to the passenger)
                    <textarea rows={2} value={reason} onChange={(x) => setReason(x.target.value)} />
                  </label>
                  <div className="row">
                    <button className="danger" disabled={busy || reason.trim().length < 3} onClick={() => stop(a.id)}>Confirm rejection</button>
                    <button className="ghost" disabled={busy} onClick={() => setStopping(null)}>Cancel</button>
                  </div>
                </td></tr>
              )}
            </React.Fragment>
          ))}</tbody>
        </table>
      )}
    </section>
  );
}
