import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Empty } from '../ui.jsx';

const ENTITIES = ['user', 'staff', 'application', 'ticket', 'institution', 'station', 'fare'];

export default function Audit() {
  const [f, setF] = useState({ action: '', entity: '', from: '', to: '' });
  const [applied, setApplied] = useState(f);
  const load = useCallback(() => api.audit(applied), [applied]);
  const { data, error, reload } = useLoad(load);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <section className="wide">
      <div className="bar"><h2>Audit log</h2><button className="ghost" onClick={reload}>Refresh</button></div>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); setApplied({ ...f, action: f.action.trim() }); }}>
        <input placeholder="Action contains… (e.g. ticket)" value={f.action} onChange={set('action')} aria-label="Action" />
        <select value={f.entity} onChange={set('entity')} aria-label="Entity">
          <option value="">Any item</option>
          {ENTITIES.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <input type="date" value={f.from} onChange={set('from')} aria-label="From date" />
        <input type="date" value={f.to} onChange={set('to')} aria-label="To date" />
        <button className="primary">Filter</button>
      </form>
      {error && <div className="error">{error}</div>}
      {data && data.length === 0 && <Empty hint="Try wider dates or a different action.">Nothing logged for these filters.</Empty>}
      <table>
        <thead><tr><th>Time</th><th>Action</th><th>Entity</th><th>Actor</th></tr></thead>
        <tbody>{(data || []).map((a) => (
          <tr key={a.id}>
            <td>{new Date(a.createdAt).toLocaleString()}</td><td><code>{a.action}</code></td>
            <td>{a.entity}{a.entityId ? ` ${String(a.entityId).slice(0, 8)}` : ''}</td>
            <td>{a.staffId ? 'staff' : a.userId ? 'passenger' : 'system'}</td>
          </tr>
        ))}</tbody>
      </table>
    </section>
  );
}
