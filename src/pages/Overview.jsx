import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Icon, Badge, RequestCard, Cards, ago } from '../ui.jsx';

// Work that needs a person. Each is a card with its own count.
const WAITING = [
  ['identityChecks', 'Identity checks', 'Passengers who sent their NIC and photo', 'identity', 'queue', 'Review checks'],
  ['officerRegistrations', 'Officer sign-ups', 'New institution officers to approve', 'newuser', 'staff', 'Review sign-ups'],
  ['applicationsAwaitingPayment', 'Awaiting payment', 'Season applications not yet paid', 'apps', 'apps', 'See applications'],
  ['employmentChanges', 'Employment changes', 'With the institution officers', 'changes', null],
  ['waitingForOfficer', 'New employees', 'Waiting for an officer to confirm', 'employees', null],
];
const STATS = [
  ['activeTickets', 'Active season tickets', null],
  ['passengers', 'Passengers', 'passengers'],
  ['verifiedPassengers', 'Verified passengers', 'passengers'],
  ['rejectedPassengers', 'Rejected passengers', 'passengers'],
  ['staffAccounts', 'Staff accounts', 'staff'],
];

/** The newest requests an admin can act on, so the first screen already shows who is waiting. */
function useLatest(enabled) {
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (!enabled) return undefined;
    let dead = false;
    Promise.allSettled([api.pendingUsers(), api.staff()]).then(([users, staff]) => {
      if (dead) return;
      const checks = users.status === 'fulfilled' && Array.isArray(users.value)
        ? users.value.map((u) => ({ key: `u${u.id}`, kind: 'check', name: u.fullName, at: u.submittedAt, sub: `${u.passengerType}${u.institution ? ` · ${u.institution}` : ''}` })) : [];
      const officers = staff.status === 'fulfilled' && Array.isArray(staff.value)
        ? staff.value.filter((s) => s.approvalStatus === 'pending')
          .map((s) => ({ key: `s${s.id}`, kind: 'officer', name: s.fullName, at: s.createdAt, sub: `${s.designation ? `${s.designation} · ` : ''}${s.institution || ''}` })) : [];
      setItems([...checks, ...officers].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 6));
    });
    return () => { dead = true; };
  }, [enabled]);
  return items;
}

export default function Overview({ goTo }) {
  const { data, error, loading, reload } = useLoad(api.overview);
  const latest = useLatest(!!data);
  const open = (tab) => tab && goTo && goTo(tab);
  const waiting = data ? WAITING.reduce((n, [k]) => n + (data[k] || 0), 0) : 0;
  return (
    <section className="wide full-width">
      <div className="bar"><h2>Overview</h2><button className="ghost" onClick={reload}><Icon name="refresh" size={16} /> Refresh</button></div>
      {error && <div className="error">{error}</div>}
      {loading && !data && <p className="muted">Loading…</p>}
      {data && (
        <>
          <div className="section-title"><h2>Waiting for you</h2>{waiting > 0 && <span className="count">{waiting}</span>}</div>
          {waiting === 0 && <div className="allclear">All clear. New requests show up here as passengers and officers register.</div>}
          <div className="waiting">
            {WAITING.map(([key, label, hint, icon, tab, cta]) => (
              <button key={key} className={`wcard${data[key] ? ' has' : ''}`} disabled={!tab || !goTo} onClick={() => open(tab)}>
                <span className="wcard-top"><span className="icon-wrap"><Icon name={icon} /></span><span className="big">{data[key]}</span></span>
                <strong>{label}</strong><small>{hint}</small>
                {tab && goTo && data[key] > 0 && <span className="go">{cta} <Icon name="arrow" size={16} /></span>}
              </button>
            ))}
          </div>

          {latest.length > 0 && (
            <>
              <div className="section-title"><h2>Latest requests</h2></div>
              <Cards>
                {latest.map((r) => (
                  <RequestCard key={r.key} name={r.name} subtitle={r.sub} tone="urgent" time={ago(r.at)}
                    tag={<Badge tone="wait">{r.kind === 'check' ? 'Identity check' : 'Officer sign-up'}</Badge>}
                    actions={<button className="primary" onClick={() => open(r.kind === 'check' ? 'queue' : 'staff')}>Review</button>} />
                ))}
              </Cards>
            </>
          )}

          <h3 className="stats-title">System totals</h3>
          <div className="stats">
            {STATS.map(([key, label, tab]) => (
              <button key={key} className="stat" disabled={!tab || !goTo} onClick={() => open(tab)}>
                <strong>{data[key]}</strong><span>{label}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
