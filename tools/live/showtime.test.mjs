// node showtime.test.mjs      the time helper against daylight saving, next-day, half-hour zones and the night clocks change
import { showTime, shareTime, homeToMs, setTimes, endOfDay, cleanZone, HOME } from '/home/claude/manifesttexas/livesite/time.js';
let ok = 0, bad = 0; const eq = (what, got, want) => { if (JSON.stringify(got) === JSON.stringify(want)) ok++; else { bad++; console.log('WRONG', what, '\n   got ', JSON.stringify(got), '\n   want', JSON.stringify(want)) } };
const at = s => Date.parse(s), MIX = '2027-01-31T02:00:00.000Z', DEC24 = Date.parse('2026-12-24T23:11:00Z'), T = (iso, tz, lang, now = DEC24) => showTime(iso, { tz, lang, now }), Z = s => new Date(s).toISOString();

/* the Mix-Off (Sat Jan 30, 8 PM Central) around the world */
eq('Austin', T(MIX, 'America/Chicago', 'en-US').line, 'Sat, Jan 30, 8 PM CT'); eq('Austin same', T(MIX, 'America/Chicago', 'en-US').home, '');
eq('New York', T(MIX, 'America/New_York', 'en-US').line, 'Sat, Jan 30, 9 PM your time (8 PM CT)');
eq('LA', T(MIX, 'America/Los_Angeles', 'en-US').line, 'Sat, Jan 30, 6 PM your time (8 PM CT)');
eq('London', T(MIX, 'Europe/London', 'en-GB').line, 'Sun 31 Jan, 02:00 your time (Sat 20:00 US Central)');
eq('London phone set to US English', T(MIX, 'Europe/London', 'en-US').line, 'Sun, Jan 31, 2 AM your time (Sat 8 PM US Central)');
eq('Berlin', T(MIX, 'Europe/Berlin', 'de-DE').line, 'Sun 31 Jan, 03:00 your time (Sat 20:00 US Central)');
eq('Kolkata', T(MIX, 'Asia/Kolkata', 'en-IN').line, 'Sun 31 Jan, 7:30 AM your time (Sat 8 PM US Central)');
eq('Sydney', T(MIX, 'Australia/Sydney', 'en-AU').line, 'Sun 31 Jan, 1 PM your time (Sat 8 PM US Central)');
eq('Kathmandu :45', T(MIX, 'Asia/Kathmandu', 'en-GB').at, '07:45'); eq('Kiritimati +14', T(MIX, 'Pacific/Kiritimati', 'en-GB').main, 'Sun 31 Jan, 16:00');
eq('Honolulu, same day earlier', T(MIX, 'Pacific/Honolulu', 'en-US').line, 'Sat, Jan 30, 4 PM your time (8 PM CT)');
eq('Mexico City has the same clock in January', T(MIX, 'America/Mexico_City', 'es-MX').line, 'Sat 30 Jan, 8 PM your time'); eq('and an hour less in July', T('2027-07-11T01:00:00Z', 'America/Mexico_City', 'es-MX').line, 'Sat 10 Jul, 7 PM your time (8 PM US Central)'); eq('Sao Paulo', T(MIX, 'America/Sao_Paulo', 'pt-BR').line, 'Sat 30 Jan, 23:00 your time (20:00 US Central)'); eq('Regina keeps one clock all year: same as Texas in winter', T(MIX, 'America/Regina', 'en-CA').line, 'Sat, Jan 30, 8 PM your time');
eq('Winnipeg stopped changing its clocks (zone data 2026f), so its Central time is an hour off Texas in winter', T(MIX, 'America/Winnipeg', 'en-CA').line, +process.versions.tz.slice(0, 4) >= 2026 ? 'Sat, Jan 30, 9 PM your time (8 PM US Central)' : 'Sat, Jan 30, 8 PM your time');
eq('home boxes, London', T(MIX, 'Europe/London', 'en-GB').tile, { top: 'Sun Jan', big: '31', zone: 'Your time', clock: '02:00', under: 'Sat 20:00 US Central' });
eq('home boxes, Austin', T(MIX, 'America/Chicago', 'en-US').tile, { top: 'Sat, Jan', big: '30', zone: 'Central time', clock: '8 PM', under: '' });
eq('share', shareTime(MIX), 'Sat, Jan 30, 8 PM US Central (9 PM New York, 2 AM Sun London)');

/* the weeks when one place has changed its clocks and the other has not */
eq('Mar 13: before both', T('2027-03-14T03:00:00Z', 'Europe/London', 'en-GB').line, 'Sun 14 Mar, 03:00 your time (Sat 21:00 US Central)');
eq('Mar 20, 8 PM CDT: only 5 hours apart', T('2027-03-21T01:00:00Z', 'Europe/London', 'en-GB').line, 'Sun 21 Mar, 01:00 your time (Sat 20:00 US Central)');
eq('Mar 27, 8 PM CDT: the very minute UK clocks jump', T('2027-03-28T01:00:00Z', 'Europe/London', 'en-GB').line, 'Sun 28 Mar, 02:00 your time (Sat 20:00 US Central)');
eq('Oct 30, 8 PM CDT: the very minute UK clocks fall back', T('2027-10-31T01:00:00Z', 'Europe/London', 'en-GB', at('2027-10-01T12:00:00Z')).line, 'Sun 31 Oct, 01:00 your time (Sat 20:00 US Central)');
eq('Nov 6, 8 PM CDT: the US has not changed yet', T('2027-11-07T01:00:00Z', 'Europe/London', 'en-GB').at, '01:00');
eq('Sydney after its change', T('2027-04-04T01:00:00Z', 'Australia/Sydney', 'en-AU').at, '11 AM'); eq('Phoenix in winter', T(MIX, 'America/Phoenix', 'en-US').at, '7 PM'); eq('Phoenix in summer', T('2027-07-11T01:00:00Z', 'America/Phoenix', 'en-US').at, '6 PM');

/* what the control room types, as a moment */
eq('winter', Z(homeToMs('2027-01-30', '20:00')), MIX); eq('summer', Z(homeToMs('2027-07-10', '20:00')), '2027-07-11T01:00:00.000Z');
eq('1:59 before the jump', Z(homeToMs('2027-03-14', '01:59')), '2027-03-14T07:59:00.000Z'); eq('3:00 right after it', Z(homeToMs('2027-03-14', '03:00')), '2027-03-14T08:00:00.000Z');
eq('2:30 never happens that night: it means 3:30', Z(homeToMs('2027-03-14', '02:30')), '2027-03-14T08:30:00.000Z');
eq('1:30 happens twice in November: the first', Z(homeToMs('2027-11-07', '01:30')), '2027-11-07T06:30:00.000Z'); eq('or the second, when the set before it is later', Z(homeToMs('2027-11-07', '01:30', Date.parse('2027-11-07T07:00:00Z'))), '2027-11-07T07:30:00.000Z');
for (let d = Date.UTC(2026, 11, 1); d < Date.UTC(2028, 0, 1); d += 864e5) for (const hm of ['00:00', '04:30', '12:00', '20:00', '23:45']) { const y = new Date(d).toISOString().slice(0, 10), t = showTime(homeToMs(y, hm), { tz: HOME, lang: 'en-GB', now: d }); if (t.at !== hm || !t.day.includes(' ' + +y.slice(8) + ' ')) { bad++; console.log('WRONG round trip', y, hm, t.main) } else ok++ }
eq('last day to apply', Z(endOfDay('2027-01-10')), '2027-01-11T05:59:00.000Z'); eq('last day to apply, in summer', Z(endOfDay('2027-07-10')), '2027-07-11T04:59:00.000Z');
eq('last day to apply, read in Sydney', T(endOfDay('2027-01-10'), 'Australia/Sydney', 'en-AU').line, 'Mon 11 Jan, 4:59 PM your time (Sun 11:59 PM US Central)');

/* tonight, tomorrow: in the reader's days */
eq('London, Saturday noon', T(MIX, 'Europe/London', 'en-GB', at('2027-01-30T12:00:00Z')).soon, 'Tonight, after midnight'); eq('Austin, Saturday noon', T(MIX, HOME, 'en-US', at('2027-01-30T18:00:00Z')).soon, 'Tonight');
eq('Sydney, Sunday 9 AM', T(MIX, 'Australia/Sydney', 'en-AU', at('2027-01-30T22:00:00Z')).soon, 'Today'); eq('Sydney, Saturday 9 AM', T(MIX, 'Australia/Sydney', 'en-AU', at('2027-01-29T22:00:00Z')).soon, 'Tomorrow');
eq('London, half past midnight', T(MIX, 'Europe/London', 'en-GB', at('2027-01-31T00:30:00Z')).soon, 'Tonight'); eq('25 minutes to go', T(MIX, 'Asia/Kolkata', 'en-IN', at('2027-01-31T01:35:00Z')).soon, 'In 25 min');
eq('London, Christmas Eve', T(MIX, 'Europe/London', 'en-GB').soon, 'In 38 days'); eq('Austin, Christmas Eve', T(MIX, HOME, 'en-US').soon, 'In 37 days'); eq('late start', T(MIX, HOME, 'en-US', at('2027-01-31T02:10:00Z')).soon, 'Any minute');
eq('across New Year', T('2027-01-01T04:00:00Z', 'Europe/London', 'en-GB').line, 'Fri 1 Jan, 04:00 your time (Thu 22:00 US Central)'); eq('a year away says the year', T('2028-01-30T02:00:00Z', HOME, 'en-US').main, 'Sat, Jan 29, 2028, 8 PM');

/* set times */
const S = (iso, L) => setTimes(iso, L).map(x => [x.name, x.a && Z(x.a).slice(5, 16), x.b && Z(x.b).slice(5, 16)]);
eq('past midnight', S('2027-01-31T02:00:00Z', ['8:00 PM – 9:30 PM · TRYPT', '9:30 PM - 11:00 PM | KLERGY', '11:30 PM – 1:00 AM · 4SCYTHE', '1:00 AM · Closing', 'Doors at the venue']),
  [['TRYPT', '01-31T02:00', '01-31T03:30'], ['KLERGY', '01-31T03:30', '01-31T05:00'], ['4SCYTHE', '01-31T05:30', '01-31T07:00'], ['Closing', '01-31T07:00', '01-31T08:00'], ['Doors at the venue', 0, 0]]);
eq('the night clocks go forward (Mar 13 to 14, 2027)', S('2027-03-14T03:00:00Z', ['9:00 PM – 1:30 AM · A', '1:30 AM – 3:30 AM · B', '3:30 AM – 5:00 AM · C']), [['A', '03-14T03:00', '03-14T07:30'], ['B', '03-14T07:30', '03-14T08:30'], ['C', '03-14T08:30', '03-14T10:00']]);
eq('the night clocks go back (Nov 6 to 7, 2027)', S('2027-11-07T02:00:00Z', ['9:00 PM – 1:30 AM · A', '1:30 AM – 3:00 AM · B']), [['A', '11-07T02:00', '11-07T06:30'], ['B', '11-07T06:30', '11-07T09:00']]);

/* odd input */
eq('no date', showTime('').line, ''); eq('nonsense zone falls back to home', T(MIX, 'Mars/Base', 'en-US').line, 'Sat, Jan 30, 8 PM CT'); eq('a zone from a form is checked', [cleanZone('Europe/London'), cleanZone('<b>'), cleanZone(5)], ['Europe/London', '', '']);
console.log(`${ok} right, ${bad} wrong`); process.exit(bad ? 1 : 0);
