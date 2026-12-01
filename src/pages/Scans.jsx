import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Badge, Cards, Empty, Facts, RequestCard } from '../ui.jsx';

const RESULT = { valid: 'Valid', expired: 'Expired', revoked: 'Cancelled', invalid: 'Not valid' };
const TONE = { valid: 'good', expired: 'wait', revoked: 'bad', invalid: 'bad' };

/** Admin: every time an inspector checked a ticket, newest first. */
export default function Scans() {
  const [q, setQ] = useState('');
  const [result, setResult] = useState('');
  const [applied, setApplied] = useState({ q: '', result: '' });
  const load = useCallback(() => api.scans(applied.q, applied.result), [applied]);
  const { data, error, loading } = useLoad(load);
  const list = (data && data.items) || [];

  return (
    <section className="wide">
      <h2>Ticket scans <span className="count">{data ? data.total : 0}</span></h2>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); setApplied({ q: q.trim(), result }); }}>
        <input type="text" placeholder="Passenger name" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={result} aria-label="Scan result" onChange={(e) => { setResult(e.target.value); setApplied({ q: q.trim(), result: e.target.value }); }}>
          <option value="">Any result</option>
          {Object.entries(RESULT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="primary">Search</button>
      </form>
      {error && <div className="error">{error}</div>}
      {loading && !data && <p className="muted">Loading…</p>}
      {data && list.length === 0 && <Empty hint="Checks made with the station app appear here.">No ticket scans found.</Empty>}
      <Cards>
        {list.map((s) => (
          <RequestCard key={s.id} name={s.holderName} subtitle={`${s.fromStation} to ${s.toStation}`}
            badge={<Badge tone={TONE[s.result]}>{RESULT[s.result] || s.result}</Badge>} time={new Date(s.scannedAt).toLocaleString()}>
            <Facts items={[['Checked by', s.inspector || 'Unknown'], ['Station', s.station || 'Not recorded']]} />
          </RequestCard>
        ))}
      </Cards>
    </section>
  );
}
