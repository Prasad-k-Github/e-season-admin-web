import React, { useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import DecisionBox from './DecisionBox.jsx';

const KIND = {
  transfer: 'Moving to your institution',
  details: 'Changed job details',
  rejoin: 'Asking to rejoin',
};
const fmt = (d) => (d ? new Date(d).toLocaleString() : '');

function Line({ label, now, next }) {
  if (!next) return null;
  return (<><dt>{label}</dt><dd>{now ? <><s>{now}</s> → </> : null}<strong>{next}</strong></dd></>);
}

export default function Changes() {
  const { data, error, loading, reload } = useLoad(api.employmentChanges);
  const [open, setOpen] = useState(null);
  const list = data || [];

  return (
    <section className="wide">
      <div className="bar">
        <h2>Profile changes and transfers <span className="count">{list.length}</span></h2>
        <button className="ghost" onClick={reload}>Refresh</button>
      </div>
      <p className="hint">Employees who changed their job details, or who say they now work at your institution. Only your institution sees these.</p>
      {error && <div className="error">{error}</div>}
      {loading && !data && <p className="muted">Loading…</p>}
      {data && list.length === 0 && <p className="muted">Nothing waiting.</p>}
      {list.map((c) => (
        <div className="card app" key={c.id}>
          <div className="app-head">
            <div><strong>{c.fullName}</strong><small>NIC •••••{c.nicLast4} · {c.phone}</small></div>
            <div className="right"><span className="tag">{KIND[c.kind] || c.kind}</span><small>{fmt(c.requestedAt)}</small></div>
          </div>
          <dl>
            {c.kind === 'transfer' && (<><dt>Moving from</dt><dd>{c.fromInstitution}</dd></>)}
            <Line label="Designation" now={c.kind === 'transfer' ? '' : c.currentDesignation} next={c.newDesignation} />
            <Line label="Employee no." now={c.kind === 'transfer' ? '' : c.currentEmployeeNo} next={c.newEmployeeNo} />
            {c.kind === 'rejoin' && !c.newDesignation && !c.newEmployeeNo && (<><dt>Request</dt><dd>Confirm again that this person works at your institution.</dd></>)}
          </dl>
          {open === c.id ? (
            <DecisionBox approveLabel="Confirm" onDecide={async (d, r) => { await api.employmentDecision(c.id, d, r); setOpen(null); reload(); }} />
          ) : <button className="ghost" onClick={() => setOpen(c.id)}>Review</button>}
        </div>
      ))}
    </section>
  );
}
