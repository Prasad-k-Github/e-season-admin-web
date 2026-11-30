import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Badge, Cards, Empty, Facts, RequestCard } from '../ui.jsx';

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
      {data && list.length === 0 && <Empty hint="Applications appear here when passengers apply for a season ticket.">No applications.</Empty>}
      <Cards>
        {list.map((a) => {
          const open = a.status === 'approved_awaiting_payment' || a.status === 'pending_institution_approval';
          return (
            <RequestCard key={a.id} name={a.holderName} subtitle={`${a.passengerType}${a.institution ? ` · ${a.institution}` : ''}`}
              badge={<Badge status={a.status}>{STATUS[a.status] || a.status}</Badge>}
              actions={open && stopping !== a.id && <button className="danger-outline" onClick={() => { setStopping(a.id); setReason(''); setErr(''); }}>Reject</button>}>
              <div className="route"><strong>{a.fromStation}</strong><span aria-hidden="true">→</span><strong>{a.toStation}</strong></div>
              <Facts items={[['Class', a.ticketClass], ['Period', `${a.period}${a.durationMonths ? ` × ${a.durationMonths}` : ''}`],
                ['Starts', fmt(a.startDate)], ['Fare', `LKR ${a.fareLkr.toLocaleString()}`], ['Reason', a.rejectionReason]]} />
              {stopping === a.id && (
                <div className="req-extra">
                  <label>Reason (shown to the passenger)
                    <textarea rows={2} value={reason} onChange={(x) => setReason(x.target.value)} />
                  </label>
                  <div className="row">
                    <button className="danger" disabled={busy || reason.trim().length < 3} onClick={() => stop(a.id)}>Confirm rejection</button>
                    <button className="ghost" disabled={busy} onClick={() => setStopping(null)}>Cancel</button>
                  </div>
                </div>
              )}
            </RequestCard>
          );
        })}
      </Cards>
    </section>
  );
}
