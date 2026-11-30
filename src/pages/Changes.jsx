import React, { useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import DecisionBox from './DecisionBox.jsx';
import { Badge, Cards, Empty, Facts, RequestCard, ago } from '../ui.jsx';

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
      {data && list.length === 0 && <Empty hint="Job changes and transfers to your institution appear here.">Nothing waiting.</Empty>}
      <Cards>
        {list.map((c) => (
          <RequestCard key={c.id} name={c.fullName} subtitle={`NIC •••••${c.nicLast4} · ${c.phone}`} tone="urgent" time={ago(c.requestedAt)}
            tag={<Badge tone="wait">{KIND[c.kind] || c.kind}</Badge>}
            actions={open === c.id
              ? <DecisionBox approveLabel="Confirm" onDecide={async (d, r) => { await api.employmentDecision(c.id, d, r); setOpen(null); reload(); }} />
              : <button className="primary" onClick={() => setOpen(c.id)}>Review</button>}>
            <dl className="facts">
              {c.kind === 'transfer' && (<><dt>Moving from</dt><dd>{c.fromInstitution}</dd></>)}
              <Line label="Designation" now={c.kind === 'transfer' ? '' : c.currentDesignation} next={c.newDesignation} />
              <Line label="Employee no." now={c.kind === 'transfer' ? '' : c.currentEmployeeNo} next={c.newEmployeeNo} />
              {c.kind === 'rejoin' && !c.newDesignation && !c.newEmployeeNo && (<><dt>Request</dt><dd>Confirm again that this person works at your institution.</dd></>)}
            </dl>
          </RequestCard>
        ))}
      </Cards>
    </section>
  );
}
