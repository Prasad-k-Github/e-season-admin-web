import React from 'react';

const PATHS = {
  overview: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  identity: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6zM9 12l2 2 4-4',
  apps: 'M4 7a2 2 0 012-2h12a2 2 0 012 2v3a2 2 0 000 4v3a2 2 0 01-2 2H6a2 2 0 01-2-2v-3a2 2 0 000-4zM14 6v12',
  users: 'M9 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5M17 11a3 3 0 100-6M21.5 19c0-2.4-1.6-4-4-4.5',
  building: 'M4 20V6l8-3 8 3v14M9 20v-4h6v4M8 9h2M14 9h2M8 12h2M14 12h2',
  staff: 'M4 6h16v12H4zM8 11a2 2 0 100-4 2 2 0 000 4zM5.5 16c.4-1.6 1.4-2.5 2.5-2.5s2.1.9 2.5 2.5M14 9h4M14 12h4',
  catalog: 'M12 21s7-5.6 7-11a7 7 0 10-14 0c0 5.4 7 11 7 11zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  audit: 'M7 4h10a1 1 0 011 1v15l-3-2-3 2-3-2-3 2V5a1 1 0 011-1zM9 9h6M9 13h6',
  account: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4.5 20c.8-3.4 3.7-5.5 7.5-5.5s6.7 2.1 7.5 5.5',
  announcements: 'M4 10v4h3l7 4V6L7 10zM17 9a4 4 0 010 6',
  changes: 'M4 12h12M12 7l5 5-5 5M20 5v14',
  employees: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  newuser: 'M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM3 20c0-3.3 3-5.5 7-5.5M18 9v6M15 12h6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  refresh: 'M20 12a8 8 0 11-2.3-5.6M20 4v5h-5',
};

export function Icon({ name, size = 20 }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name] || PATHS.overview} />
    </svg>
  );
}

const TONE = {
  verified: 'good', paid: 'good', approved: 'good', active: 'good', confirmed: 'good',
  pending_verification: 'wait', pending_institution_approval: 'wait', approved_awaiting_payment: 'wait', pending: 'wait',
  rejected: 'bad', cancelled: 'muted', removed: 'bad', disabled: 'muted',
};

/** Small coloured status pill. `tone` is picked from the status when not given. */
export function Badge({ status, tone, children }) {
  return <span className={`badge ${tone || TONE[status] || 'muted'}`}>{children}</span>;
}

/** Round initials, coloured from the name so people are easy to tell apart in a list. */
export function Avatar({ name = '', size = 34 }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return (
    <span className="avatar" style={{ width: size, height: size, '--hue': h, fontSize: size * 0.38 }} aria-hidden="true">{initials}</span>
  );
}

/** Empty list: says what it means and, optionally, what to do next. */
export function Empty({ children, hint }) {
  return (
    <div className="empty">
      <p>{children}</p>
      {hint && <small>{hint}</small>}
    </div>
  );
}

/** "5 minutes ago", "2 days ago"; falls back to the date for old items. */
export function ago(value) {
  if (!value) return '';
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} d ago`;
  return new Date(t).toLocaleDateString();
}

/** One request or record as a card: who it is about, what it is, the facts, and what you can do. */
export function RequestCard({ name, subtitle, tag, badge, time, children, actions, tone }) {
  return (
    <article className={`card req${tone ? ` ${tone}` : ''}`}>
      <header className="req-head">
        <Avatar name={name} size={40} />
        <div className="req-who"><strong>{name}</strong>{subtitle && <small>{subtitle}</small>}</div>
      </header>
      {(tag || badge || time) && <div className="req-meta"><span className="req-tags">{tag}{badge}</span>{time && <small>{time}</small>}</div>}
      {children}
      {actions && <footer className="req-actions">{actions}</footer>}
    </article>
  );
}

/** Label/value pairs in a tidy grid. Items with no value are skipped. */
export function Facts({ items }) {
  const shown = items.filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (!shown.length) return null;
  return (
    <dl className="facts">
      {shown.map(([k, v]) => (<React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>))}
    </dl>
  );
}

export const Cards = ({ children }) => <div className="cards">{children}</div>;
