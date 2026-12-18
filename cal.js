// Calendar math, UTC-only so DST never shifts a day. Shared by the browser and test/cal.test.js.
(function (root) {
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const DOW = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const dim = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const dow = (y, m, d) => new Date(Date.UTC(y, m, d)).getUTCDay();
  const weekdayNames = ws => DOW.slice(ws).concat(DOW.slice(0, ws));

  // Weeks of a month as rows of 7 cells: day number or null.
  function monthGrid(y, m, ws) {
    const cells = Array((dow(y, m, 1) - ws + 7) % 7).fill(null);
    for (let d = 1; d <= dim(y, m); d++) cells.push(d);
    while (cells.length % 7) cells.push(null);
    const weeks = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    return weeks;
  }

  // Every week that touches year y, each as 7 {y,m,d}.
  function yearWeeks(y, ws) {
    const cur = new Date(Date.UTC(y, 0, 1));
    cur.setUTCDate(1 - ((cur.getUTCDay() - ws + 7) % 7));
    const weeks = [];
    do {
      const wk = [];
      for (let i = 0; i < 7; i++) {
        wk.push({ y: cur.getUTCFullYear(), m: cur.getUTCMonth(), d: cur.getUTCDate() });
        cur.setUTCDate(cur.getUTCDate() + 1);
      }
      weeks.push(wk);
    } while (cur.getUTCFullYear() <= y);
    return weeks;
  }

  // Paydays in year y, grouped by month (12 arrays of day numbers). `iso` is any one payday; step is 7 or 14 days.
  function payMonths(y, iso, step) {
    const [a, b, c] = iso.split('-').map(Number), DAY = 864e5, start = Date.UTC(y, 0, 1), end = Date.UTC(y, 11, 31);
    const off = Math.round((Date.UTC(a, b - 1, c) - start) / DAY), out = Array.from({ length: 12 }, () => []);
    for (let t = start + ((off % step + step) % step) * DAY; t <= end; t += step * DAY) { const d = new Date(t); out[d.getUTCMonth()].push(d.getUTCDate()); }
    return out;
  }

  const api = { MONTHS, DOW, dim, dow, weekdayNames, monthGrid, yearWeeks, payMonths };
  if (typeof module !== 'undefined') module.exports = api; else root.Cal = api;
})(this);
