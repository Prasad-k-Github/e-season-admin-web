import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Badge, Empty } from '../ui.jsx';

const CLASSES = { first: 'First', second: 'Second', third: 'Third' };
const PERIODS = { weekly: 'Weekly', monthly: 'Monthly', quarterly: 'Quarterly' };
const dateOnly = (d) => String(d || '').slice(0, 10);

function StationRow({ s, reload }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ name: s.name, line: s.line || '', lineOrder: s.lineOrder ?? '', hasSeatReservation: !!s.hasSeatReservation });
  const [err, setErr] = useState('');
  async function save() {
    setErr('');
    try { await api.updateStation(s.id, { name: f.name.trim(), line: f.line.trim(), lineOrder: f.lineOrder === '' ? null : Number(f.lineOrder), hasSeatReservation: f.hasSeatReservation }); setEdit(false); reload(); } catch (x) { setErr(x.message); }
  }
  if (!edit) {
    return (<tr><td>{s.name}</td><td>{s.line || ''}</td><td>{s.lineOrder ?? ''}</td><td>{s.hasSeatReservation ? 'Yes' : ''}</td>
      <td><button className="link" onClick={() => setEdit(true)} aria-label={`Edit ${s.name}`}>Edit</button></td></tr>);
  }
  return (
    <tr><td><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label={`Name of ${s.name}`} /></td>
      <td><input value={f.line} onChange={(e) => setF({ ...f, line: e.target.value })} aria-label={`Line of ${s.name}`} /></td>
      <td><input type="number" min="1" max="999" value={f.lineOrder} onChange={(e) => setF({ ...f, lineOrder: e.target.value })} aria-label={`Order on line of ${s.name}`} /></td>
      <td><input type="checkbox" checked={f.hasSeatReservation} onChange={(e) => setF({ ...f, hasSeatReservation: e.target.checked })} aria-label={`Seat reservation at ${s.name}`} /></td>
      <td><button className="link" onClick={save}>Save</button> <button className="link" onClick={() => setEdit(false)}>Cancel</button>{err && <small className="bad-text"> {err}</small>}</td></tr>
  );
}

function Stations({ stations, reload }) {
  const [f, setF] = useState({ name: '', line: '', lineOrder: '', hasSeatReservation: false });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');

  async function add(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.createStation({ name: f.name.trim(), line: f.line.trim() || undefined, lineOrder: f.lineOrder === '' ? undefined : Number(f.lineOrder), hasSeatReservation: f.hasSeatReservation });
      setMsg(`Added ${f.name.trim()}.`); setF({ name: '', line: '', lineOrder: '', hasSeatReservation: false }); reload();
    } catch (x) { setErr(x.message); }
  }

  return (
    <div className="card">
      <h2>Stations <span className="count">{stations.length}</span></h2>
      <form className="inline" onSubmit={add}>
        <input placeholder="Station name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required minLength={2} />
        <input placeholder="Line (e.g. Main)" value={f.line} onChange={(e) => setF({ ...f, line: e.target.value })} />
        <input type="number" min="1" max="999" placeholder="Order on line (1 = first)" title="Position along the line; lets inspectors at stations between two ends check tickets" value={f.lineOrder} onChange={(e) => setF({ ...f, lineOrder: e.target.value })} />
        <label className="check"><input type="checkbox" checked={f.hasSeatReservation} onChange={(e) => setF({ ...f, hasSeatReservation: e.target.checked })} />Seat reservation</label>
        <button className="primary">Add</button>
      </form>
      {msg && <div className="ok">{msg}</div>}{err && <div className="error">{err}</div>}
      <input className="search" placeholder="Search stations…" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="table-scroll"><table>
        <thead><tr><th>Name</th><th>Line</th><th>Order on line</th><th>Seat reservation</th><th></th></tr></thead>
        <tbody>{stations.filter((s) => `${s.name} ${s.line || ''}`.toLowerCase().includes(q.trim().toLowerCase())).map((s) => <StationRow key={s.id} s={s} reload={reload} />)}</tbody>
      </table></div>
    </div>
  );
}

const PTYPES = { private: 'Private', government: 'Government', both: 'Both' };
const PAGE = 25;

/** One filter column: a dropdown whose options show how many fares match. */
function Column({ label, options, counts, value, onChange, allLabel }) {
  return (
    <label className="fcol">
      <span className="fcol-label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{allLabel}</option>
        {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v} ({counts?.[k] ?? 0})</option>)}
      </select>
    </label>
  );
}

function FareRow({ r, onChanged }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(String(r.amountLkr));
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState('');

  async function save() {
    setErr('');
    try { await api.updateFare(r.id, Number(amount)); setEditing(false); onChanged(); } catch (x) { setErr(x.message); }
  }
  async function remove() {
    setErr('');
    try { await api.deleteFare(r.id); onChanged(); } catch (x) { setErr(x.message); }
  }
  return (
    <tr>
      <td>{r.fromStation} → {r.toStation}</td>
      <td><Badge tone="muted">{CLASSES[r.ticketClass]}</Badge></td>
      <td>{PERIODS[r.period]}</td>
      <td>{r.passengerType ? PTYPES[r.passengerType] : 'Both'}</td>
      <td className="num">
        {editing
          ? <input className="amount" type="number" min="0" step="0.01" aria-label={`Amount for ${r.fromStation} to ${r.toStation}`} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          : r.amountLkr.toLocaleString()}
        {err && <small className="bad-text">{err}</small>}
      </td>
      <td>{dateOnly(r.effectiveFrom)}</td>
      <td className="actions">
        {editing ? (<><button className="link" onClick={save}>Save</button><button className="link" onClick={() => { setEditing(false); setAmount(String(r.amountLkr)); }}>Cancel</button></>)
          : confirm ? (<><button className="link bad-text" onClick={remove}>Confirm delete</button><button className="link" onClick={() => setConfirm(false)}>Keep</button></>)
            : (<><button className="link" onClick={() => setEditing(true)}>Edit</button><button className="link bad-text" onClick={() => setConfirm(true)}>Delete</button></>)}
      </td>
    </tr>
  );
}

function ImportFares({ onDone }) {
  const [csv, setCsv] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');

  async function pick(e) {
    const file = e.target.files?.[0];
    if (file) setCsv(await file.text());
  }
  async function send(e) {
    e.preventDefault(); setErr(''); setRes(null); setBusy(true);
    try { setRes(await api.importFares(csv)); onDone(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <form className="import" onSubmit={send}>
      <p className="hint">Upload or paste a CSV with the columns <code>From, To, Class, Season, Passenger type, Amount LKR, Effective from</code>.
        Class is first, second or third; Season is weekly, monthly or quarterly; Passenger type is Both, Government or Private. A row that matches an existing fare updates its amount.</p>
      <label>CSV file<input type="file" accept=".csv,text/csv" onChange={pick} /></label>
      <label>Or paste the rows<textarea rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder="From,To,Class,Season,Passenger type,Amount LKR" /></label>
      <button className="primary" disabled={busy || !csv.trim()}>{busy ? 'Importing…' : 'Import fares'}</button>
      {err && <div className="error">{err}</div>}
      {res && (
        <div className={res.errors.length ? 'error' : 'ok'}>
          {res.added} added, {res.updated} updated, {res.errors.length} skipped.
          {res.errors.slice(0, 10).map((x) => <small key={x.line}>Line {x.line}: {x.message}</small>)}
        </div>
      )}
    </form>
  );
}

function Fares({ stations }) {
  const [filters, setFilters] = useState({ q: '', ticketClass: '', period: '', passengerType: '', sort: '' });
  const [page, setPage] = useState(0);
  const load = useCallback(() => api.fares({ ...filters, limit: PAGE, offset: page * PAGE }), [filters, page]);
  const { data, error, reload } = useLoad(load);
  const [panel, setPanel] = useState('');
  const empty = { fromStationId: '', toStationId: '', ticketClass: 'second', period: 'monthly', passengerType: '', amountLkr: '' };
  const [f, setF] = useState(empty);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const filter = (k) => (v) => { setFilters((x) => ({ ...x, [k]: v })); setPage(0); };

  async function add(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try {
      await api.createFare({
        fromStationId: f.fromStationId, toStationId: f.toStationId, ticketClass: f.ticketClass, period: f.period,
        passengerType: f.passengerType || null, amountLkr: Number(f.amountLkr),
      });
      setMsg('Fare added.'); setF(empty); reload();
    } catch (x) { setErr(x.message); }
  }

  const opts = stations.map((s) => <option key={s.id} value={s.id}>{s.name}</option>);
  const items = data?.items || [];
  const total = data?.total || 0;
  const cat = data?.categories || {};
  const anyFilter = Object.values(filters).some(Boolean);

  return (
    <div className="card">
      <div className="bar">
        <h2>Fares <span className="count">{total}</span></h2>
        <div className="row">
          <button className={panel === 'add' ? 'tab-btn on' : 'tab-btn'} onClick={() => setPanel(panel === 'add' ? '' : 'add')}>Add a fare</button>
          <button className={panel === 'import' ? 'tab-btn on' : 'tab-btn'} onClick={() => setPanel(panel === 'import' ? '' : 'import')}>Import CSV</button>
        </div>
      </div>
      <p className="hint">Fares live in the database. One row per route, class, season type and passenger type. The monthly rate is used for quarterly seasons of government passengers.</p>

      {panel === 'add' && (
        <form className="grid panel" onSubmit={add}>
          <label>From<select value={f.fromStationId} onChange={set('fromStationId')} required><option value="">Select…</option>{opts}</select></label>
          <label>To<select value={f.toStationId} onChange={set('toStationId')} required><option value="">Select…</option>{opts}</select></label>
          <label>Class<select value={f.ticketClass} onChange={set('ticketClass')}>{Object.entries(CLASSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Season type<select value={f.period} onChange={set('period')}>{Object.entries(PERIODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Passenger type<select value={f.passengerType} onChange={set('passengerType')}><option value="">Both</option><option value="private">Private</option><option value="government">Government</option></select></label>
          <label>Amount (LKR)<input type="number" min="0" step="0.01" value={f.amountLkr} onChange={set('amountLkr')} required /></label>
          <div className="full"><button className="primary">Add fare</button></div>
        </form>
      )}
      {panel === 'import' && <div className="panel"><ImportFares onDone={reload} /></div>}
      {msg && <div className="ok">{msg}</div>}{(err || error) && <div className="error">{err || error}</div>}

      <div className="filter-row">
        <label className="fcol grow"><span className="fcol-label">Search</span>
          <input placeholder="Station name…" value={filters.q} onChange={(e) => filter('q')(e.target.value)} />
        </label>
        <Column label="Class" allLabel="All classes" options={CLASSES} counts={cat.ticketClass} value={filters.ticketClass} onChange={filter('ticketClass')} />
        <Column label="Season" allLabel="All seasons" options={PERIODS} counts={cat.period} value={filters.period} onChange={filter('period')} />
        <Column label="For" allLabel="All passengers" options={PTYPES} counts={cat.passengerType} value={filters.passengerType} onChange={filter('passengerType')} />
        <label className="fcol"><span className="fcol-label">Sort by</span>
          <select value={filters.sort} onChange={(e) => filter('sort')(e.target.value)}>
            <option value="">Route</option>
            <option value="amount_asc">Amount: low to high</option>
            <option value="amount_desc">Amount: high to low</option>
          </select>
        </label>
        {anyFilter && <button className="link fclear" onClick={() => { setFilters({ q: '', ticketClass: '', period: '', passengerType: '', sort: '' }); setPage(0); }}>Clear</button>}
      </div>

      {data && items.length === 0 ? <Empty hint="Clear a filter, or add or import fares.">No fares match.</Empty> : (
        <div className="table-scroll">
          <table>
            <thead><tr><th>Route</th><th>Class</th><th>Season</th><th>For</th><th>LKR</th><th>From</th><th /></tr></thead>
            <tbody>{items.map((r) => <FareRow key={r.id} r={r} onChanged={reload} />)}</tbody>
          </table>
        </div>
      )}
      {total > PAGE && (
        <div className="pager">
          <button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="muted">{page * PAGE + 1}–{Math.min((page + 1) * PAGE, total)} of {total}</span>
          <button disabled={(page + 1) * PAGE >= total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

function TrainTimes() {
  const { data, reload } = useLoad(api.timetableSummary);
  const [csv, setCsv] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  async function pick(e) { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }
  async function send(e) {
    e.preventDefault(); setErr(''); setRes(null); setBusy(true);
    try { setRes(await api.importTimetable(csv)); reload(); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  const sample = data && data.sources.find((x) => x.source === 'sample');
  return (
    <div className="card">
      <h2>Train times</h2>
      <p className="muted">{data ? `${data.trains} trains, ${data.rows} rows loaded.` : 'Loading…'}
        {sample ? ' Some rows are invented sample data; passengers see a "sample data" notice until you import the real timetable.' : ''}</p>
      <form className="import" onSubmit={send}>
        <p className="hint">Upload or paste a CSV with the columns <code>From, To, Train no, Train name, Type, Departs, Arrives, Runs on, Source</code>.
          Times are 24 hour (06:35). Runs on is Daily, Weekdays, Weekends, Saturday, Sunday or days like Mon;Wed;Fri. Station names must match the Stations list.
          Leave Source empty (or write official) for real timetable data; write sample for invented demo rows. A row for the same train and stations updates its times.</p>
        <label>CSV file<input type="file" accept=".csv,text/csv" onChange={pick} /></label>
        <label>Or paste the rows<textarea rows={5} value={csv} onChange={(e) => setCsv(e.target.value)} placeholder="From,To,Train no,Train name,Type,Departs,Arrives,Runs on" /></label>
        <button className="primary" disabled={busy || !csv.trim()}>{busy ? 'Importing…' : 'Import train times'}</button>
        {err && <div className="error">{err}</div>}
        {res && (
          <div className={res.errors.length ? 'error' : 'ok'}>
            {res.added} added, {res.updated} updated, {res.errors.length} skipped.
            {res.errors.slice(0, 10).map((x) => <small key={x.line}>Line {x.line}: {x.message}</small>)}
          </div>
        )}
      </form>
    </div>
  );
}

/** A month's season tickets can be bought from the 25th of the month before until the 5th of that month. */
export function windowFor(month) {
  const m = /^(\d{4})-(\d{2})$/.exec(month || '');
  if (!m) return { opensOn: '', closesOn: '' };
  const y = Number(m[1]); const mo = Number(m[2]);
  const pad = (n) => String(n).padStart(2, '0');
  const prev = mo === 1 ? `${y - 1}-12` : `${y}-${pad(mo - 1)}`;
  return { opensOn: `${prev}-25`, closesOn: `${y}-${pad(mo)}-05` };
}

function Windows() {
  const { data, error, reload } = useLoad(api.windows);
  const [month, setMonth] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const dates = windowFor(month);

  async function add(e) {
    e.preventDefault(); setErr(''); setMsg('');
    try { await api.createWindow({ monthFor: month, ...dates }); setMsg(`Window added for ${month}.`); setMonth(''); reload(); }
    catch (x) { setErr(x.message); }
  }

  return (
    <div className="card">
      <h2>Application windows</h2>
      <p className="muted">A month's season tickets can be bought only from the 25th of the month before until the 5th of that month. Choose the month and the dates fill in.
        Passengers are held to these dates when the server has ENFORCE_APPLICATION_WINDOWS=true.</p>
      <form className="grid" onSubmit={add}>
        <label>Month<input type="month" value={month} onChange={(e) => setMonth(e.target.value)} required /></label>
        <label>Opens on<input type="date" value={dates.opensOn} readOnly tabIndex={-1} /></label>
        <label>Closes on<input type="date" value={dates.closesOn} readOnly tabIndex={-1} /></label>
        <div className="full"><button className="primary" disabled={!month}>Add window</button></div>
      </form>
      {msg && <div className="ok">{msg}</div>}{(err || error) && <div className="error">{err || error}</div>}
      <table>
        <thead><tr><th>Month</th><th>Opens on</th><th>Closes on</th></tr></thead>
        <tbody>{(data || []).map((w) => (<tr key={w.id}><td>{dateOnly(w.monthFor).slice(0, 7)}</td><td>{dateOnly(w.opensOn)}</td><td>{dateOnly(w.closesOn)}</td></tr>))}</tbody>
      </table>
    </div>
  );
}

const SECTIONS = [['fares', 'Fares'], ['stations', 'Stations'], ['times', 'Train times'], ['windows', 'Application windows']];

export default function Catalog() {
  const st = useLoad(api.stations);
  const stations = Array.isArray(st.data) ? st.data : [];
  const [section, setSection] = useState('fares');
  return (
    <section className="wide full-width">
      <div className="bar"><h2>Stations &amp; fares</h2></div>
      <div className="seg" role="tablist" aria-label="Section">
        {SECTIONS.map(([k, label]) => (
          <button key={k} role="tab" aria-selected={section === k} className={section === k ? 'seg-btn on' : 'seg-btn'} onClick={() => setSection(k)}>
            {label}{k === 'stations' && stations.length ? <span className="chip-n">{stations.length}</span> : null}
          </button>
        ))}
      </div>
      {st.error && <div className="error">{st.error}</div>}
      {section === 'fares' && <Fares stations={stations} />}
      {section === 'stations' && <Stations stations={stations} reload={st.reload} />}
      {section === 'times' && <TrainTimes />}
      {section === 'windows' && <Windows />}
    </section>
  );
}
