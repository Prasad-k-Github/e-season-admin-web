import React, { useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Badge, Empty } from '../ui.jsx';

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
      <input className="search" placeholder="Search by name or official number…" value={q} onChange={(e) => setQ(e.target.value)} />
      {data && list.length === 0 ? <Empty hint="Try a different search, or add the institution above.">No institutions found.</Empty> : (
        <div className="table-scroll">
          <table>
            <thead><tr><th>Name</th><th>Official number</th><th>Organisation code</th><th>Status</th></tr></thead>
            <tbody>{list.map((i) => (
              <tr key={i.id}>
                <td><strong>{i.name}</strong></td>
                <td><RefCell inst={i} onSaved={reload} /></td>
                <td><code>{i.orgAuthCode}</code></td>
                <td><Badge status={i.isActive ? 'active' : 'disabled'}>{i.isActive ? 'Active' : 'Disabled'}</Badge></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
