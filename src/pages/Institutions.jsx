import React, { useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Badge, Cards, Empty, Facts, RequestCard } from '../ui.jsx';

function RefCell({ inst, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(inst.officialRef || '');
  const [err, setErr] = useState('');

  async function save() {
    setErr('');
    try { await api.updateInstitution(inst.id, value.trim()); setEditing(false); onSaved(); } catch (x) { setErr(x.message); }
  }
  if (!editing) {
    return (
      <>
        {inst.officialRef ? <code>{inst.officialRef}</code> : <span className="muted">Not set</span>}{' '}
        <button className="link" onClick={() => setEditing(true)} aria-label={`Edit official number of ${inst.name}`}>{inst.officialRef ? 'Edit' : 'Add'}</button>
      </>
    );
  }
  return (
    <span className="ref-edit">
      <input value={value} onChange={(e) => setValue(e.target.value)} maxLength={100} aria-label={`Official number for ${inst.name}`} autoFocus />
      <button className="link" onClick={save}>Save</button>
      <button className="link" onClick={() => { setEditing(false); setValue(inst.officialRef || ''); setErr(''); }}>Cancel</button>
      {err && <small className="bad-text">{err}</small>}
    </span>
  );
}

function ImportInstitutions({ onDone }) {
  const [csv, setCsv] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  async function pick(e) { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }
  async function send(e) {
    e.preventDefault(); setErr(''); setRes(null); setBusy(true);
    try { setRes(await api.importInstitutions(csv)); onDone(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <form className="import" onSubmit={send}>
      <p className="hint">Upload or paste a CSV with the columns <code>Name, Official number</code> (the number is optional).
        A name that already exists is kept; its official number is updated when you give one. Each new institution gets its own organisation code.</p>
      <label>CSV file<input type="file" accept=".csv,text/csv" onChange={pick} /></label>
      <label>Or paste the rows<textarea rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder="Name,Official number" /></label>
      <button className="primary" disabled={busy || !csv.trim()}>{busy ? 'Importing…' : 'Import institutions'}</button>
      {err && <div className="error">{err}</div>}
      {res && (
        <div className={res.errors.length ? 'error' : 'ok'}>
          {res.added} added, {res.updated} updated, {res.unchanged} already there, {res.errors.length} skipped.
          {res.errors.slice(0, 10).map((x) => <small key={x.line}>Line {x.line}: {x.message}</small>)}
        </div>
      )}
    </form>
  );
}

export default function Institutions() {
  const { data, error, reload } = useLoad(api.institutions);
  const [name, setName] = useState('');
  const [ref, setRef] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');

  async function add(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      const r = await api.createInstitution(name.trim(), ref.trim());
      setMsg(`Created "${r.name}". Organisation code: ${r.orgAuthCode} (give it to the institution; staff enter it when registering).`);
      setName(''); setRef(''); reload();
    } catch (x) { setErr(x.message); }
  }

  async function toggle(i) {
    setErr(''); setMsg('');
    if (i.isActive && !window.confirm(`Disable ${i.name}? New employees will not be able to pick it.`)) return;
    try { await api.setInstitutionActive(i.id, !i.isActive); reload(); } catch (x) { setErr(x.message); }
  }

  const list = (data || []).filter((i) => `${i.name} ${i.officialRef || ''}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <section className="wide full-width">
      <div className="bar"><h2>Institutions <span className="count">{(data || []).length}</span></h2></div>
      <div className="card">
        <h3>Add an institution</h3>
        <form className="grid" onSubmit={add}>
          <label>Institution name<input placeholder="e.g. Department of Pensions" value={name} onChange={(e) => setName(e.target.value)} required minLength={3} /></label>
          <label>Official number (optional)<input placeholder="Gazette or Treasury reference" value={ref} onChange={(e) => setRef(e.target.value)} maxLength={100} /></label>
          <div className="full"><button className="primary">Add institution</button></div>
        </form>
        {msg && <div className="ok">{msg}</div>}
        {(err || error) && <div className="error">{err || error}</div>}
      </div>
      <div className="card">
        <h3>Import many institutions</h3>
        <ImportInstitutions onDone={reload} />
      </div>
      <input className="search" placeholder="Search by name or official number…" value={q} onChange={(e) => setQ(e.target.value)} />
      {data && list.length === 0 && <Empty hint="Try a different search, or add the institution above.">No institutions found.</Empty>}
      <Cards>
        {list.map((i) => (
          <RequestCard key={i.id} name={i.name}
            actions={<button className={i.isActive ? 'danger' : 'primary'} onClick={() => toggle(i)}>{i.isActive ? 'Disable' : 'Enable'}</button>}
            badge={<Badge status={i.isActive ? 'active' : 'disabled'}>{i.isActive ? 'Active' : 'Disabled'}</Badge>}>
            <Facts items={[['Official number', <RefCell inst={i} onSaved={reload} />], ['Organisation code', <code>{i.orgAuthCode}</code>]]} />
          </RequestCard>
        ))}
      </Cards>
    </section>
  );
}
