import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Badge, Cards, Empty, Facts, RequestCard } from '../ui.jsx';

const STATUS = { active: 'Active', expired: 'Expired', revoked: 'Cancelled' };
const PAY = { success: 'Paid', refunded: 'Refunded', failed: 'Failed', pending: 'Pending' };

function CancelBox({ t, onDone }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [err, setErr] = useState('');
  async function go(e) {
    e.preventDefault(); setErr('');
    try { await api.cancelTicket(t.id, reason.trim()); onDone(); } catch (x) { setErr(x.message); }
  }
  if (!open) return <button className="danger" onClick={() => setOpen(true)}>Cancel and refund</button>;
  return (
    <form className="inline" onSubmit={go}>
      <input placeholder="Reason (the passenger is told)" value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} />
      <button className="danger">Confirm cancel</button>
      {err && <small className="bad-text">{err}</small>}
    </form>
  );
}

function FailedPayments() {
  const { data } = useLoad(api.failedPayments);
  const list = data || [];
  return (
    <>
      <h3>Failed payments <span className="count">{list.length}</span></h3>
      {data && list.length === 0 && <Empty hint="Declined payments appear here.">No failed payments.</Empty>}
      <Cards>
        {list.map((p) => (
          <RequestCard key={p.id} name={p.holderName} subtitle={`${p.fromStation} to ${p.toStation}`}
            badge={<Badge status="rejected">Failed</Badge>} time={new Date(p.createdAt).toLocaleString()}>
            <Facts items={[['Amount', `Rs. ${p.amountLkr}`], ['Phone', p.phone]]} />
          </RequestCard>
        ))}
      </Cards>
    </>
  );
}

/** Admin: season tickets with their payments. */
export default function Tickets() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [applied, setApplied] = useState({ q: '', status: '' });
  const load = useCallback(() => api.tickets(applied.q, applied.status), [applied]);
  const { data, error, loading } = useLoad(load);
  const list = (data && data.items) || [];

  return (
    <section className="wide">
      <h2>Tickets &amp; payments <span className="count">{data ? data.total : 0}</span></h2>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); setApplied({ q: q.trim(), status }); }}>
        <input type="text" placeholder="Passenger name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} aria-label="Ticket status" onChange={(e) => { setStatus(e.target.value); setApplied({ q: q.trim(), status: e.target.value }); }}>
          <option value="">Any status</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="primary">Search</button>
      </form>
      {error && <div className="error">{error}</div>}
      {loading && !data && <p className="muted">Loading…</p>}
      {data && list.length === 0 && <Empty hint="Tickets appear here once passengers pay.">No tickets found.</Empty>}
      <Cards>
        {list.map((t) => (
          <RequestCard key={t.id} name={t.holderName} subtitle={`${t.fromStation} to ${t.toStation}`}
            badge={<Badge status={t.status === 'active' ? 'active' : 'disabled'}>{STATUS[t.status] || t.status}</Badge>}
            time={`Issued ${new Date(t.issuedAt).toLocaleDateString()}`}
            actions={t.status !== 'revoked' ? <CancelBox t={t} onDone={() => setApplied((a) => ({ ...a }))} /> : undefined}>
            <Facts items={[['Class', t.ticketClass], ['Valid', `${String(t.validFrom).slice(0, 10)} to ${String(t.validTo).slice(0, 10)}`],
              ['Payment', t.amountLkr === null ? '–' : `Rs. ${t.amountLkr} (${PAY[t.paymentStatus] || t.paymentStatus})`],
              ['Cancelled because', t.revokedReason || undefined]]} />
          </RequestCard>
        ))}
      </Cards>
      <FailedPayments />
    </section>
  );
}
