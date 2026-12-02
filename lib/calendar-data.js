// Calendar data — turns a farrier's appointments and invoices into a per-day picture:
// the appointments booked that day, and the horses actually worked ("done").
//
// Plain script, like lib/pricing.js: pages load it with <script src="/lib/calendar-data.js">
// and use window.FarriCalendar. It only reads what the page already loaded; it writes nothing.
// Needs lib/pricing.js loaded first (FarriPricing.itemHorseLabel).
//
// "Horses done" for a day = one entry per horse on that day's invoices (by invoice date),
// topped up with horses on that day's completed/invoiced appointments that no invoice line
// already covers. Same rules as the desktop Calendar tab (index.html CalendarView).
(function (root) {
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; // local date, never UTC
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const startOfWeek = (d) => addDays(d, -d.getDay()); // weeks start Sunday
  const norm = (s) => String(s || '').trim().toLowerCase();
  function parseKey(k) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(k || ''));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function toDate(v) {
    if (!v) return null;
    if (v.toDate) return v.toDate();
    if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
    const d = new Date(v);
    return isNaN(d) ? null : d;
  }

  // Horses booked on an appointment: per-horse requests, else the plain horse names.
  function horsesOf(a) {
    if (Array.isArray(a.horseRequests) && a.horseRequests.length) {
      return a.horseRequests.map(r => ({ name: r.horseName || 'Horse', services: r.services || [] }));
    }
    return (a.horseNames || []).map(n => ({ name: n, services: a.services || [] }));
  }

  const isDone = (a) => a.status === 'completed' || a.status === 'invoiced' || !!a.invoiced;
  const isLive = (a) => a.status !== 'cancelled';

  // { 'YYYY-MM-DD': { appts: [...sorted by time], done: [{ horse, customer, farm, services, invoiceNumber }] } }
  function groupByDay(appointments, invoices) {
    const P = root.FarriPricing;
    const days = {};
    const day = (k) => (days[k] = days[k] || { appts: [], done: [] });
    (appointments || []).forEach(a => {
      if (!a.requestedDate) return;
      day(String(a.requestedDate).slice(0, 10)).appts.push(a);
    });
    Object.values(days).forEach(d => d.appts.sort((x, y) => String(x.requestedTime || '99').localeCompare(String(y.requestedTime || '99'))));

    (invoices || []).forEach(inv => {
      if (inv.status === 'cancelled') return;
      const d = toDate(inv.createdAt);
      if (!d || isNaN(d)) return;
      const perHorse = {};
      (inv.items || []).forEach(it => {
        // "Multiple horses × 10" for a group line, so the day's recap shows how many.
        const horse = P ? P.itemHorseLabel({ horseName: it.horseName, qty: it.qty }) : String(it.horseName || '');
        if (!horse) return;
        const id = norm(horse);
        perHorse[id] = perHorse[id] || { horse, customer: inv.customerName || '', farm: inv.customerFarmName || '', services: [], invoiceNumber: inv.invoiceNumber || '' };
        const svc = it.serviceNameSnapshot || it.description || it.serviceName;
        if (svc) perHorse[id].services.push(svc);
      });
      Object.values(perHorse).forEach(h => day(keyOf(d)).done.push(h));
    });

    Object.values(days).forEach(d => {
      d.appts.forEach(a => {
        if (!isDone(a)) return;
        horsesOf(a).forEach(h => {
          const dup = d.done.some(x => norm(x.horse) === norm(h.name) && norm(x.customer) === norm(a.customerName));
          if (!dup) d.done.push({ horse: h.name, customer: a.customerName || '', farm: a.farmName || '', services: h.services, invoiceNumber: '' });
        });
      });
    });
    return days;
  }

  // What a day cell shows: live appointments split into confirmed / other, and horses done.
  function summarize(day) {
    const live = ((day && day.appts) || []).filter(isLive);
    const confirmed = live.filter(a => a.status === 'confirmed').length;
    return { confirmed, other: live.length - confirmed, done: ((day && day.done) || []).length };
  }

  // Month grid as rows of 7: null for the blanks before the 1st / after the last day.
  function monthWeeks(year, month) {
    const first = new Date(year, month, 1);
    const count = new Date(year, month + 1, 0).getDate();
    const cells = Array(first.getDay()).fill(null);
    for (let i = 1; i <= count; i++) cells.push(new Date(year, month, i));
    while (cells.length % 7) cells.push(null);
    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  }

  root.FarriCalendar = { keyOf, parseKey, addDays, startOfWeek, toDate, horsesOf, isDone, isLive, groupByDay, summarize, monthWeeks };
})(typeof window !== 'undefined' ? window : globalThis);
