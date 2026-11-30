import React from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Icon } from '../ui.jsx';

// Work that needs a person. Shown first, as a departure board.
const BOARD = [
  ['identityChecks', 'Identity checks waiting', 'Passengers who uploaded their NIC and selfie', 'queue'],
  ['officerRegistrations', 'Officer sign-ups waiting', 'New institution officers need your approval', 'staff'],
  ['employmentChanges', 'Employment changes waiting', 'Waiting for the institution officer', null],
  ['waitingForOfficer', 'New employees waiting for an officer', 'Government passengers not yet confirmed', null],
  ['applicationsAwaitingPayment', 'Applications awaiting payment', 'Approved, not paid yet', 'apps'],
];
const STATS = [
  ['activeTickets', 'Active season tickets', null],
  ['passengers', 'Passengers', 'passengers'],
  ['verifiedPassengers', 'Verified passengers', 'passengers'],
  ['rejectedPassengers', 'Rejected passengers', 'passengers'],
  ['staffAccounts', 'Staff accounts', 'staff'],
];

export default function Overview({ goTo }) {
  const { data, error, loading, reload } = useLoad(api.overview);
  const open = (tab) => tab && goTo && goTo(tab);
  const waiting = data ? BOARD.reduce((n, [k]) => n + (data[k] || 0), 0) : 0;
  return (
    <section className="wide">
      <div className="bar"><h2>Overview</h2><button className="ghost" onClick={reload}><Icon name="refresh" size={16} /> Refresh</button></div>
      {error && <div className="error">{error}</div>}
      {loading && !data && <p className="muted">Loading…</p>}
      {data && (
        <>
          <div className="board">
            <div className="board-head"><h2>Waiting for you</h2><small>{waiting === 0 ? 'Nothing is waiting' : `${waiting} to handle`}</small></div>
            {BOARD.map(([key, label, hint, tab]) => (
              <button key={key} className={`board-row${data[key] ? '' : ' zero'}`} disabled={!tab || !goTo} onClick={() => open(tab)}>
                <span className="board-count">{data[key]}</span>
                <span><strong>{label}</strong><small>{hint}</small></span>
                {tab && goTo && <span className="board-go"><Icon name="arrow" /></span>}
              </button>
            ))}
            {waiting === 0 && <div className="board-clear">All clear. New work shows up here as passengers and officers register.</div>}
          </div>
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
