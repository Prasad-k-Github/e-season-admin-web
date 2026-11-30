import React from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';

const TILES = [
  ['identityChecks', 'Identity checks waiting', 'queue'],
  ['officerRegistrations', 'Officer sign-ups waiting', 'staff'],
  ['waitingForOfficer', 'New employees waiting for an officer', null],
  ['employmentChanges', 'Employment changes waiting', null],
  ['applicationsAwaitingPayment', 'Applications awaiting payment', 'apps'],
  ['activeTickets', 'Active season tickets', null],
  ['passengers', 'Passengers', 'passengers'],
  ['verifiedPassengers', 'Verified passengers', 'passengers'],
  ['rejectedPassengers', 'Rejected passengers', 'passengers'],
  ['staffAccounts', 'Staff accounts', 'staff'],
];

export default function Overview({ goTo }) {
  const { data, error, loading, reload } = useLoad(api.overview);
  return (
    <section className="wide">
      <div className="bar"><h2>Overview</h2><button className="ghost" onClick={reload}>Refresh</button></div>
      {error && <div className="error">{error}</div>}
      {loading && !data && <p className="muted">Loading…</p>}
      {data && (
        <div className="tiles">
          {TILES.map(([key, label, tab]) => (
            <button key={key} className={`tile${tab && goTo ? ' click' : ''}`} disabled={!tab || !goTo} onClick={() => tab && goTo && goTo(tab)}>
              <strong>{data[key]}</strong><span>{label}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
