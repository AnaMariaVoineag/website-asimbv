import { useEffect, useRef, useState } from 'react';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon } from '../../components/icons';

// Writes the same Romanian text the site already reads ("21 mai 2026", "21-24 mai 2026", "Septembrie 2026"),
// so events typed by hand before and events picked here look and sort the same. The text box stays editable.
const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
const MODES = [
  { id: 'day', label: 'O zi' },
  { id: 'range', label: 'Interval' },
  { id: 'month', label: 'Lună' },
];

const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const split = (value) => value.split('-').map(Number); // "2026-05-21" -> [2026, 5, 21]

const toText = (mode, from, to, month) => {
  if (mode === 'month') {
    if (!month) return null;
    const [y, m] = split(month);
    const name = MONTHS[m - 1];
    return `${name[0].toUpperCase()}${name.slice(1)} ${y}`;
  }
  if (!from) return null;
  const [y1, m1, d1] = split(from);
  if (mode === 'day' || !to || to === from) return `${d1} ${MONTHS[m1 - 1]} ${y1}`;
  const [y2, m2, d2] = split(to);
  if (y1 === y2 && m1 === m2) return `${d1}-${d2} ${MONTHS[m1 - 1]} ${y1}`;
  if (y1 === y2) return `${d1} ${MONTHS[m1 - 1]} - ${d2} ${MONTHS[m2 - 1]} ${y1}`;
  return `${d1} ${MONTHS[m1 - 1]} ${y1} - ${d2} ${MONTHS[m2 - 1]} ${y2}`;
};

// Reads the current text back into the picker, so opening it shows the date already set.
const fromText = (text) => {
  const t = (text ?? '').toLowerCase().trim();
  const range = t.match(/^(\d{1,2})\s*-\s*(\d{1,2})\s+([a-zăâîșț]+)\s+(\d{4})$/);
  if (range) {
    const m = MONTHS.indexOf(range[3]);
    if (m >= 0) return { mode: 'range', from: iso(+range[4], m, +range[1]), to: iso(+range[4], m, +range[2]) };
  }
  // Across months or years: "10 septembrie - 2 octombrie 2026", "28 decembrie 2026 - 3 ianuarie 2027".
  const across = t.match(/^(\d{1,2})\s+([a-zăâîșț]+)(?:\s+(\d{4}))?\s*-\s*(\d{1,2})\s+([a-zăâîșț]+)\s+(\d{4})$/);
  if (across) {
    const m1 = MONTHS.indexOf(across[2]);
    const m2 = MONTHS.indexOf(across[5]);
    const y2 = +across[6];
    const y1 = across[3] ? +across[3] : y2;
    if (m1 >= 0 && m2 >= 0) return { mode: 'range', from: iso(y1, m1, +across[1]), to: iso(y2, m2, +across[4]) };
  }
  const day = t.match(/^(\d{1,2})\s+([a-zăâîșț]+)\s+(\d{4})$/);
  if (day) {
    const m = MONTHS.indexOf(day[2]);
    if (m >= 0) return { mode: 'day', from: iso(+day[3], m, +day[1]), to: '' };
  }
  const month = t.match(/^([a-zăâîșț]+)\s+(\d{4})$/);
  if (month) {
    const m = MONTHS.indexOf(month[1]);
    if (m >= 0) return { mode: 'month', month: `${month[2]}-${pad(m + 1)}` };
  }
  return { mode: 'day' };
};

const WEEKDAYS = ['L', 'Ma', 'Mi', 'J', 'V', 'S', 'D'];
const SHORT_MONTHS = ['ian', 'feb', 'mar', 'apr', 'mai', 'iun', 'iul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const capitalize = (text) => `${text[0].toUpperCase()}${text.slice(1)}`;

const todayIso = () => {
  const d = new Date();
  return iso(d.getFullYear(), d.getMonth(), d.getDate());
};

// Days shown for a month: Monday-first weeks, with the neighbouring months' days as blanks.
const monthCells = (year, month) => {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: days }, (_, i) => iso(year, month, i + 1)),
  ];
};

const DayCalendar = ({ view, onView, mode, from, to, onPick }) => {
  const [hover, setHover] = useState(null);
  const today = todayIso();
  const step = (delta) => {
    const d = new Date(view.year, view.month + delta, 1);
    onView({ year: d.getFullYear(), month: d.getMonth() });
  };
  // While the end of a range is being chosen, the hovered day previews it.
  const end = mode === 'range' ? to || (from && hover && hover > from ? hover : '') : '';

  return (
    <div className="adm-cal">
      <div className="adm-cal-head">
        <button type="button" className="adm-icon-btn" onClick={() => step(-1)} aria-label="Luna anterioară"><ChevronLeftIcon size={16} /></button>
        <span className="adm-cal-title">{capitalize(MONTHS[view.month])} {view.year}</span>
        <button type="button" className="adm-icon-btn" onClick={() => step(1)} aria-label="Luna următoare"><ChevronRightIcon size={16} /></button>
      </div>
      <div className="adm-cal-grid" onMouseLeave={() => setHover(null)}>
        {WEEKDAYS.map((w) => <span key={w} className="adm-cal-weekday">{w}</span>)}
        {monthCells(view.year, view.month).map((day, i) => {
          if (!day) return <span key={`blank-${i}`} />;
          const isStart = day === from;
          const isEnd = Boolean(end) && day === end;
          const inRange = Boolean(end) && day > from && day < end;
          const classes = ['adm-cal-day'];
          if (isStart || isEnd) classes.push('is-selected');
          if (inRange) classes.push('is-in-range');
          if (day === today) classes.push('is-today');
          return (
            <button
              key={day}
              type="button"
              className={classes.join(' ')}
              onClick={() => onPick(day)}
              onMouseEnter={() => setHover(day)}
              aria-pressed={isStart || isEnd}
              aria-label={`${Number(day.slice(8))} ${MONTHS[view.month]} ${view.year}`}
            >
              {Number(day.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
};

const MonthCalendar = ({ year, onYear, value, onPick }) => (
  <div className="adm-cal">
    <div className="adm-cal-head">
      <button type="button" className="adm-icon-btn" onClick={() => onYear(year - 1)} aria-label="Anul anterior"><ChevronLeftIcon size={16} /></button>
      <span className="adm-cal-title">{year}</span>
      <button type="button" className="adm-icon-btn" onClick={() => onYear(year + 1)} aria-label="Anul următor"><ChevronRightIcon size={16} /></button>
    </div>
    <div className="adm-cal-months">
      {SHORT_MONTHS.map((name, m) => {
        const key = `${year}-${pad(m + 1)}`;
        return (
          <button
            key={key}
            type="button"
            className={`adm-cal-month ${value === key ? 'is-selected' : ''}`}
            onClick={() => onPick(key)}
            aria-pressed={value === key}
            aria-label={`${MONTHS[m]} ${year}`}
          >
            {name}
          </button>
        );
      })}
    </div>
  </div>
);

const EventDateInput = ({ value, onChange, maxLength }) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('day');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [month, setMonth] = useState('');
  const [view, setView] = useState({ year: 2026, month: 0 });
  const [year, setYear] = useState(2026);
  const rootRef = useRef(null);

  const toggle = () => {
    if (!open) {
      const parsed = fromText(value);
      setMode(parsed.mode);
      setFrom(parsed.from ?? '');
      setTo(parsed.to ?? '');
      setMonth(parsed.month ?? '');
      // Open on the month of the date already set, otherwise on the current month.
      const anchor = parsed.from ?? (parsed.month ? `${parsed.month}-01` : todayIso());
      const [y, m] = split(anchor);
      setView({ year: y, month: m - 1 });
      setYear(y);
    }
    setOpen((o) => !o);
  };

  // Close on a click outside or Esc.
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => { if (!rootRef.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Switching to Interval starts a fresh selection, so the next click is always the start.
  const selectMode = (next) => {
    if (next === mode) return;
    setMode(next);
    setTo('');
    if (next === 'range') setFrom('');
  };

  // Day: one click picks it. Range: first click is the start, the second the end (in either order).
  const pickDay = (day) => {
    if (mode === 'day') {
      setFrom(day);
      setTo('');
      return;
    }
    if (!from || to) {
      setFrom(day);
      setTo('');
    } else if (day < from) {
      setTo(from);
      setFrom(day);
    } else {
      setTo(day);
    }
  };

  const result = toText(mode, from, mode === 'range' ? to : '', month);
  const waitingForEnd = mode === 'range' && from && !to;

  const apply = () => {
    if (!result) return;
    onChange(result);
    setOpen(false);
  };

  return (
    <div className="adm-date" ref={rootRef}>
      <div className="adm-date-row">
        <input
          className="adm-input"
          maxLength={maxLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="21 mai 2026"
        />
        <button
          type="button"
          className={`adm-btn adm-date-toggle ${open ? 'is-open' : ''}`}
          onClick={toggle}
          aria-expanded={open}
          aria-label="Alege data din calendar"
        >
          <CalendarIcon size={16} />
        </button>
      </div>

      {open && (
        <div className="adm-date-popover" role="dialog" aria-label="Alege data">
          <div className="adm-date-modes" role="tablist">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                className={`adm-date-mode ${mode === m.id ? 'is-active' : ''}`}
                onClick={() => selectMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'month' ? (
            <MonthCalendar year={year} onYear={setYear} value={month} onPick={setMonth} />
          ) : (
            <DayCalendar view={view} onView={setView} mode={mode} from={from} to={to} onPick={pickDay} />
          )}

          <div className="adm-date-footer">
            <span className="adm-date-preview">
              {waitingForEnd ? `${result} → alege ziua de final` : result ?? 'Alege o dată.'}
            </span>
            <button type="button" className="adm-btn adm-btn-primary" onClick={apply} disabled={!result}>
              Aplică
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventDateInput;
