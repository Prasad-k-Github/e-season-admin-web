import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import DecisionBox from './DecisionBox.jsx';
import { Empty } from '../ui.jsx';

function Pic({ load, caption }) {
  const [src, setSrc] = useState(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let url; let dead = false;
    load().then((u) => { url = u; if (!dead) setSrc(u); }).catch((e) => !dead && setErr(e.message));
    return () => { dead = true; if (url) URL.revokeObjectURL(url); };
  }, [load]);
  return (
    <figure className="doc">
      <figcaption>{caption}</figcaption>
      {src ? <a href={src} target="_blank" rel="noreferrer"><img src={src} alt={caption} /></a>
        : <div className="muted">{err || 'Loading…'}</div>}
    </figure>
  );
}

function Request({ r, onDone }) {
  const current = () => api.docBlobUrl(r.userId, 'photo');
  const next = () => api.photoChangeBlobUrl(r.id);
  return (
    <div className="card">
      <div className="bar"><strong>{r.fullName}</strong><span className="muted">{r.referenceNumber} · {new Date(r.requestedAt).toLocaleString()}</span></div>
      <div className="docs">
        <Pic load={current} caption="Current photo" />
        <Pic load={next} caption="New photo" />
      </div>
      <p className="hint">Approve only if the new photo clearly shows the same person and their face. Station staff compare passengers with this photo.</p>
      <DecisionBox approveLabel="Approve new photo" onDecide={async (decision, reason) => {
        await api.photoChangeDecision(r.id, decision, reason); onDone();
      }} />
    </div>
  );
}

export default function PhotoChanges() {
  const { data, error, reload } = useLoad(api.photoChanges);
  return (
    <section>
      <div className="bar"><h2>Photo changes</h2><button className="ghost" onClick={reload}>Refresh</button></div>
      <p className="hint">Passengers can send a new profile photo. The old one stays until you approve the new one.</p>
      {error && <div className="error">{error}</div>}
      {data && data.length === 0 && <Empty hint="New requests appear here.">No photo changes waiting.</Empty>}
      {(data || []).map((r) => <Request key={r.id} r={r} onDone={reload} />)}
    </section>
  );
}
