import React, { useEffect, useState } from 'react';
import { session } from './api.js';
import Login from './pages/Login.jsx';
import Queue from './pages/Queue.jsx';
import Applications from './pages/Applications.jsx';
import Institutions from './pages/Institutions.jsx';
import StaffPage from './pages/Staff.jsx';
import Audit from './pages/Audit.jsx';
import Announcements from './pages/Announcements.jsx';
import PhotoChanges from './pages/PhotoChanges.jsx';
import Catalog from './pages/Catalog.jsx';
import Changes from './pages/Changes.jsx';
import Employees from './pages/Employees.jsx';
import Account from './pages/Account.jsx';
import Overview from './pages/Overview.jsx';
import Passengers from './pages/Passengers.jsx';
import Tickets from './pages/Tickets.jsx';
import Scans from './pages/Scans.jsx';
import Reports from './pages/Reports.jsx';
import { Icon, Avatar } from './ui.jsx';

const ICON = { overview: 'overview', queue: 'identity', passengers: 'users', tickets: 'apps', scans: 'identity', reports: 'overview', apps: 'apps', institutions: 'building', staff: 'staff',
  catalog: 'catalog', announcements: 'announcements', photos: 'identity', audit: 'audit', account: 'account', changes: 'changes', employees: 'employees', none: 'account' };
const GROUP = { overview: 'Work', queue: 'Work', apps: 'Work', changes: 'Work', passengers: 'People', photos: 'Work', employees: 'People', staff: 'People',
  tickets: 'People', scans: 'People', reports: 'Setup', institutions: 'Setup', catalog: 'Setup', announcements: 'Setup', audit: 'Setup', account: 'Me' };

const portalFromHash = () => (window.location.hash === '#/institution' ? 'institution' : 'admin');
const goPortal = (p) => { window.location.hash = `#/${p}`; };

const ROLE_LABEL = { admin: 'Administrator', institution_officer: 'Institution officer', station_staff: 'Station staff' };

function tabsFor(role) {
  if (role === 'admin') {
    return [['overview', 'Overview', Overview], ['queue', 'Identity checks', Queue], ['apps', 'Season applications', Applications],
      ['passengers', 'Passengers', Passengers], ['photos', 'Photo changes', PhotoChanges], ['tickets', 'Tickets & payments', Tickets], ['scans', 'Ticket scans', Scans], ['reports', 'Reports', Reports], ['staff', 'Staff accounts', StaffPage],
      ['institutions', 'Institutions', Institutions], ['catalog', 'Stations & fares', Catalog], ['announcements', 'Announcements', Announcements], ['audit', 'Audit log', Audit],
      ['account', 'My account', Account]];
  }
  if (role === 'institution_officer') {
    return [['queue', 'New employees', Queue], ['changes', 'Profile changes', Changes],
      ['employees', 'Employees', Employees], ['account', 'My account', Account]];
  }
  return [['none', 'Not available', () => (
    <p className="muted">Station staff use the station app. This web console is for administrators and institution officers.</p>
  )]];
}

export default function App() {
  const [user, setUser] = useState(() => session.get());
  const [tab, setTab] = useState(null);
  const [portal, setPortal] = useState(portalFromHash);

  useEffect(() => {
    const h = () => setPortal(portalFromHash());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);

  useEffect(() => {
    const off = () => setUser(null);
    window.addEventListener('eseason:logout', off);
    return () => window.removeEventListener('eseason:logout', off);
  }, []);

  if (!user) {
    return <Login key={portal} portal={portal} onSwitch={goPortal} onLogin={(s) => { session.set(s); setUser(s); setTab(null); }} />;
  }

  const role = user.staff.role;
  const tabs = tabsFor(role);
  const active = tabs.find((t) => t[0] === tab) || tabs[0];
  const Page = active[2];

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><img src="/train_logo.png" alt="" />E-Season <span>Admin</span></div>
        <nav aria-label="Main">
          {tabs.map(([key, label], i) => (
            <React.Fragment key={key}>
              {GROUP[key] && GROUP[key] !== GROUP[tabs[i - 1]?.[0]] && <div className="nav-group">{GROUP[key]}</div>}
              <button className={key === active[0] ? 'tab on' : 'tab'} aria-current={key === active[0] ? 'page' : undefined} onClick={() => setTab(key)}>
                <Icon name={ICON[key]} />{label}
              </button>
            </React.Fragment>
          ))}
        </nav>
        <div className="who">
          <Avatar name={user.staff.fullName} size={36} />
          <div><strong>{user.staff.fullName}</strong><small>{ROLE_LABEL[role] || role}</small></div>
          <button className="ghost" title="Sign out" onClick={() => { session.clear(); setUser(null); goPortal(role === 'admin' ? 'admin' : 'institution'); }}><Icon name="out" size={18} /><span className="sr">Sign out</span></button>
        </div>
      </aside>
      <main><Page role={role} goTo={setTab} onRenamed={() => setUser(session.get())} /></main>
    </div>
  );
}
