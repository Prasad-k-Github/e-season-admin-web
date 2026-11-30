import React, { useCallback, useState } from 'react';
import { api } from '../api.js';
import useLoad from './useLoad.js';
import { Cards, Empty, Facts, RequestCard } from '../ui.jsx';

const rs = (n) => `Rs. ${Number(n).toLocaleString('en-LK')}`;

/** Admin: money in, money refunded and the busiest routes for a date range. */
export default function Reports() {
  const [range, setRange] = useState({ from: '', to: '' });
  const [applied, setApplied] = useState(range);
  const [err, setErr] = useState('');
  const load = useCallback(() => api.reportSummary(applied.from, applied.to), [applied]);
  const { data, error } = useLoad(load);

  async function download() {
    setErr('');
    try {
      const url = await api.salesCsvUrl(applied.from, applied.to);
      const a = document.createElement('a'); a.href = url; a.download = 'e-season-sales.csv'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (x) { setErr(x.message); }
  }

  return (
    <section className="wide">
      <h2>Reports</h2>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); setApplied(range); }}>
        <label>From<input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
        <label>To<input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
        <button className="primary">Show</button>
        <button type="button" className="ghost" onClick={download}>Download CSV</button>
      </form>
      {(error || err) && <div className="error">{error || err}</div>}
      {data && (
        <>
          <Cards>
            <RequestCard name="Money in" subtitle={`${data.payments} payments`}><Facts items={[['Paid', rs(data.paidLkr)], ['Refunded', rs(data.refundedLkr)], ['Net', rs(data.netLkr)], ['Failed payments (all time)', String(data.failedPayments)]]} /></RequestCard>
            <RequestCard name="By ticket class">
              {data.byClass.length === 0 ? <p className="muted">No sales yet.</p>
                : <Facts items={data.byClass.map((c) => [c.ticketClass, `${c.tickets} tickets, ${rs(c.amountLkr)}`])} />}
            </RequestCard>
          </Cards>
          <h3>Busiest routes</h3>
          {data.topRoutes.length === 0 && <Empty hint="Routes appear once passengers pay.">No sales in this range.</Empty>}
          <Cards>
            {data.topRoutes.map((r) => (
              <RequestCard key={`${r.fromStation}-${r.toStation}`} name={`${r.fromStation} to ${r.toStation}`}>
                <Facts items={[['Tickets', String(r.tickets)], ['Amount', rs(r.amountLkr)]]} />
              </RequestCard>
            ))}
          </Cards>
        </>
      )}
    </section>
  );
}
