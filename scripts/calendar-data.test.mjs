// Tests for the calendar data logic: node --test scripts/calendar-data.test.mjs  (no network, no Firestore)
import test from 'node:test';
import assert from 'node:assert/strict';
import '../lib/pricing.js';
import '../lib/calendar-data.js';

const C = globalThis.FarriCalendar;
const ts = (y, m, d, h = 12) => ({ toDate: () => new Date(y, m - 1, d, h) });

test('dates: local keys (never UTC), parsing, week start', () => {
  assert.equal(C.keyOf(new Date(2026, 0, 5, 23, 30)), '2026-01-05'); // late evening stays on the same day
  assert.equal(C.keyOf(C.parseKey('2026-03-09')), '2026-03-09');
  assert.equal(C.parseKey('junk'), null);
  assert.equal(C.parseKey(''), null);
  assert.equal(C.keyOf(C.addDays(new Date(2026, 0, 31), 1)), '2026-02-01');
  assert.equal(C.keyOf(C.startOfWeek(new Date(2026, 11, 2))), '2026-11-29'); // Wed Dec 2 2026 → Sun Nov 29
});

test('month grid: rows of 7 with blanks around the month', () => {
  const w = C.monthWeeks(2026, 11); // December 2026 starts on a Tuesday, has 31 days
  assert.ok(w.every(r => r.length === 7));
  assert.equal(w.length, 5);
  assert.deepEqual(w[0].map(x => x && x.getDate()), [null, null, 1, 2, 3, 4, 5]);
  assert.deepEqual(w[4].map(x => x && x.getDate()), [27, 28, 29, 30, 31, null, null]);
  assert.equal(C.monthWeeks(2026, 1).flat().filter(Boolean).length, 28); // Feb 2026
});

test('days: appointments grouped by date and sorted by time, untimed last, undated skipped', () => {
  const d = C.groupByDay([
    { id: 'a', requestedDate: '2026-12-02', requestedTime: '14:00' },
    { id: 'b', requestedDate: '2026-12-02', requestedTime: '09:30' },
    { id: 'c', requestedDate: '2026-12-02' },
    { id: 'x' },
  ], []);
  assert.deepEqual(Object.keys(d), ['2026-12-02']);
  assert.deepEqual(d['2026-12-02'].appts.map(a => a.id), ['b', 'a', 'c']);
});

test('horses done: from invoice lines by invoice date, one per horse, group lines show the count', () => {
  const d = C.groupByDay([], [
    { createdAt: ts(2026, 12, 2), customerName: 'Ann', customerFarmName: 'Oak Farm', invoiceNumber: '101', items: [
      { horseName: 'Bella', serviceNameSnapshot: 'Full Set' },
      { horseName: 'bella', description: 'Pads' }, // same horse again → merged
      { horseName: 'Duke', serviceNameSnapshot: 'Trim' },
      { description: 'Trip charge' }, // no horse → not a horse
    ] },
    { createdAt: ts(2026, 12, 2), customerName: 'Bo', items: [{ horseName: 'Multiple horses', qty: 10, serviceNameSnapshot: 'Trim' }] },
    { createdAt: ts(2026, 12, 2), status: 'cancelled', items: [{ horseName: 'Ghost' }] },
    { createdAt: null, items: [{ horseName: 'Nobody' }] },
  ]);
  const done = d['2026-12-02'].done;
  assert.deepEqual(done.map(h => h.horse), ['Bella', 'Duke', 'Multiple horses × 10']);
  assert.deepEqual(done[0].services, ['Full Set', 'Pads']);
  assert.equal(done[0].customer, 'Ann'); assert.equal(done[0].farm, 'Oak Farm'); assert.equal(done[0].invoiceNumber, '101');
});

test('horses done: completed/invoiced appointments top up, without repeating horses an invoice already covers', () => {
  const d = C.groupByDay([
    { requestedDate: '2026-12-02', customerName: 'Ann', status: 'completed', horseNames: ['Bella', 'Cody'], services: ['Trim'] },
    { requestedDate: '2026-12-02', customerName: 'Ann', status: 'confirmed', horseNames: ['Ignored'] }, // not done yet
    { requestedDate: '2026-12-03', customerName: 'Bo', invoiced: true, horseRequests: [{ horseName: 'Rex', services: ['Reset'] }] },
  ], [{ createdAt: ts(2026, 12, 2), customerName: 'ANN', items: [{ horseName: 'Bella' }] }]);
  assert.deepEqual(d['2026-12-02'].done.map(h => h.horse), ['Bella', 'Cody']);
  assert.deepEqual(d['2026-12-03'].done.map(h => [h.horse, h.services]), [['Rex', ['Reset']]]);
});

test('summary: cancelled appointments are not counted; confirmed vs other; horses done', () => {
  const day = { appts: [{ status: 'confirmed' }, { status: 'confirmed' }, { status: 'pending' }, { status: 'cancelled' }, {}], done: [{}, {}] };
  assert.deepEqual(C.summarize(day), { confirmed: 2, other: 2, done: 2 });
  assert.deepEqual(C.summarize(undefined), { confirmed: 0, other: 0, done: 0 });
});

test('horsesOf: per-horse requests win over plain names', () => {
  assert.deepEqual(C.horsesOf({ horseRequests: [{ horseName: 'A', services: ['x'] }], horseNames: ['B'] }), [{ name: 'A', services: ['x'] }]);
  assert.deepEqual(C.horsesOf({ horseNames: ['B'], services: ['y'] }), [{ name: 'B', services: ['y'] }]);
  assert.deepEqual(C.horsesOf({}), []);
});
