import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Badge, Cards, Empty, Facts, RequestCard } from '../ui.jsx';

const STATUS = {
  pending_institution_approval: 'Waiting for institution', pending_verification: 'Waiting for identity check',
  verified: 'Verified', rejected: 'Rejected',
};

/** Admin: find any passenger by name, phone, e-mail or the last 4 digits of the NIC. */
export default function Passengers() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [applied, setApplied] = useState({ q: '', status: '' });
  const load = useCallback(() => api.passengers(applied.q, applied.status), [applied]);
  const { data, error, loading } = useLoad(load);
  const list = data || [];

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
            badge={<Badge status={p.verificationStatus}>{STATUS[p.verificationStatus] || p.verificationStatus}</Badge>}
            time={`Registered ${new Date(p.createdAt).toLocaleDateString()}`}>
            <Facts items={[['Phone', p.phone], ['E-mail', p.email || '–'], ['NIC', `•••••${p.nicLast4}`],
              ['Institution', p.institution ? <>{p.institution}{p.employmentStatus === 'removed' && <small>removed by institution</small>}</> : undefined]]} />
          </RequestCard>
        ))}
      </Cards>
    </section>
  );
}
