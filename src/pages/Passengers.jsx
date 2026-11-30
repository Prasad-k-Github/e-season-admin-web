import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Avatar, Badge, Empty } from '../ui.jsx';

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
      {list.length > 0 && (
        <div className="table-scroll"><table>
          <thead><tr><th>Name</th><th>Type</th><th>Status</th><th>Phone</th><th>E-mail</th><th>NIC</th><th>Institution</th><th>Registered</th></tr></thead>
          <tbody>{list.map((p) => (
            <tr key={p.id}>
              <td><span className="person"><Avatar name={p.fullName} /><strong>{p.fullName}</strong></span></td><td>{p.passengerType}</td><td><Badge status={p.verificationStatus}>{STATUS[p.verificationStatus] || p.verificationStatus}</Badge></td>
              <td>{p.phone}</td><td>{p.email || '–'}</td><td>•••••{p.nicLast4}</td>
              <td>{p.institution ? <>{p.institution}{p.employmentStatus === 'removed' && <small>removed by institution</small>}</> : '–'}</td>
              <td>{new Date(p.createdAt).toLocaleDateString()}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </section>
  );
}
