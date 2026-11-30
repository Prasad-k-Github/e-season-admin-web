import React, { useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Empty, Badge } from '../ui.jsx';

const blank = { title: '', body: '', pinned: false, startsOn: '', endsOn: '' };
const STATE_LABEL = { live: 'Showing now', scheduled: 'Scheduled', ended: 'Ended' };

export default function Announcements() {
  const { data, error, reload } = useLoad(api.announcements);
  const [f, setF] = useState(blank);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  function edit(a) {
    setEditing(a.id);
    setF({ title: a.title, body: a.body, pinned: a.pinned, startsOn: a.startsOn, endsOn: a.endsOn || '' });
    setMsg(''); setErr('');
  }
  function reset() { setEditing(null); setF(blank); }

  async function save(e) {
    e.preventDefault(); setErr(''); setMsg(''); setBusy(true);
    const body = { title: f.title, body: f.body, pinned: f.pinned, startsOn: f.startsOn || undefined, endsOn: f.endsOn || null };
    try {
      if (editing) await api.updateAnnouncement(editing, body); else await api.createAnnouncement(body);
      setMsg(editing ? 'Announcement updated.' : 'Announcement published.');
      reset(); reload();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  async function remove(a) {
    if (!window.confirm(`Delete "${a.title}"? Passengers will stop seeing it.`)) return;
    setErr('');
    try { await api.deleteAnnouncement(a.id); reload(); } catch (x) { setErr(x.message); }
  }

  return (
    <section>
      <h2>Announcements</h2>
      <p className="hint">Notices for the passenger app's home screen: delays, timetable changes, holiday trains. Pinned notices show first.
        Leave the start date empty to show it from today, and the end date empty to keep it until you delete it.</p>
      <form className="card" onSubmit={save}>
        <h3>{editing ? 'Edit announcement' : 'New announcement'}</h3>
        <label>Title<input value={f.title} onChange={set('title')} maxLength={150} required /></label>
        <label>Message<textarea rows={4} value={f.body} onChange={set('body')} maxLength={2000} required /></label>
        <div className="inline">
          <label>Show from<input type="date" value={f.startsOn} onChange={set('startsOn')} /></label>
          <label>Show until<input type="date" value={f.endsOn} onChange={set('endsOn')} /></label>
          <label className="check"><input type="checkbox" checked={f.pinned} onChange={set('pinned')} /> Pin to the top</label>
        </div>
        <div className="inline">
          <button className="primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Publish announcement'}</button>
          {editing && <button type="button" className="ghost" onClick={reset}>Cancel</button>}
        </div>
        {err && <div className="error">{err}</div>}
        {msg && <div className="ok">{msg}</div>}
      </form>
      {error && <div className="error">{error}</div>}
      {data && data.items.length === 0 && <Empty hint="Write your first notice above.">No announcements yet.</Empty>}
      {(data?.items || []).map((a) => (
        <div className="card" key={a.id}>
          <div className="bar">
            <strong>{a.pinned && <span aria-hidden="true">📌 </span>}<span>{a.title}</span></strong>
            <Badge tone={a.state === 'live' ? 'good' : a.state === 'scheduled' ? 'wait' : 'muted'}>{STATE_LABEL[a.state]}</Badge>
          </div>
          <p>{a.body}</p>
          <p className="hint">{a.startsOn}{a.endsOn ? ` to ${a.endsOn}` : ' onwards'}</p>
          <div className="inline">
            <button className="ghost" onClick={() => edit(a)}>Edit</button>
            <button className="ghost danger" onClick={() => remove(a)}>Delete</button>
          </div>
        </div>
      ))}
    </section>
  );
}
