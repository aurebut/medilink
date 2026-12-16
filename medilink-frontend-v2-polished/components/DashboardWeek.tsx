'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { buildWeekCarousel, dateKey, weekDayLabels, weekRangeLabel } from '@/lib/candidate-workspace';
import { ProfileAvatar } from './ProfileAvatar';
import styles from './DashboardWeek.module.css';

type Appointment = {
  href: string;
  id: string;
  title: string;
  detail: string;
  photo?: string | null;
  date?: string | null;
  endDate?: string | null;
  time?: string | null;
  status: string;
};

const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const longDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

export function DashboardWeek({ items, agenda }: { items: Appointment[]; agenda: string }) {
  const [offset, setOffset] = useState(0);
  const [selection, setSelection] = useState<string | null>(null);
  const now = new Date();
  const today = dateKey(now);
  const weeks = buildWeekCarousel(now, 8);
  const week = weeks[offset];
  const events = items.map(item => ({
    ...item, start: dateKey(item.date), end: dateKey(item.endDate || item.date),
  })).filter(item => item.start !== 'undated' && item.end !== 'undated')
    .sort((a, b) => a.start.localeCompare(b.start) || (a.time || '').localeCompare(b.time || ''));
  const days = week.days.map(date => {
    const key = dateKey(date);
    return { date, key, appointments: events.filter(event => event.start <= key && event.end >= key) };
  });
  const selected = days.find(day => day.key === selection);
  const next = events.find(item => item.end >= today);
  const visible = selected ? selected.appointments : offset === 0 ? (next ? [next] : [])
    : events.filter(item => item.end >= week.key && item.start <= days[6].key);
  function changeWeek(index: number) {
    setSelection(null);
    setOffset(index);
  }

  return (
    <section className={styles.schedule} aria-label="Agenda">
      <div className={styles.header}>
        <strong>{offset ? weekRangeLabel(week.start) : 'Cette semaine'}</strong>
        <Link href={agenda}>Agenda complet <ArrowUpRight size={16} aria-hidden /></Link>
      </div>
      <div className={styles.layout}>
        <div>
          <div className={styles.navigation}>
            <button type="button" aria-label="Semaine précédente" disabled={!offset} onClick={() => changeWeek(offset - 1)}><ChevronLeft size={18} /></button>
            {offset || selected
              ? <button type="button" onClick={() => changeWeek(0)}>Aujourd’hui</button>
              : <span>{weekRangeLabel(week.start)}</span>}
            <button type="button" aria-label="Semaine suivante" disabled={offset === weeks.length - 1} onClick={() => changeWeek(offset + 1)}><ChevronRight size={18} /></button>
          </div>
          <div className={styles.days}>
            {days.map(({ key, date, appointments }, i) => (
              <button type="button" key={key} aria-pressed={key === selection}
                aria-current={key === today ? 'date' : undefined}
                aria-label={`${longDate.format(date)}, ${appointments.length} mission${appointments.length > 1 ? 's' : ''}`}
                onClick={() => setSelection(key === selection ? null : key)}>
                <span>{weekDayLabels[i]}</span>
                <strong>{date.getDate()}</strong>
                {appointments.length > 0 && <i aria-hidden />}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.list} aria-live="polite">
          <span>{selected ? longDate.format(selected.date) : offset ? 'Missions de la semaine' : 'Prochaine échéance'}</span>
          {visible.map(item => (
            <Link key={item.id} className={styles.event} href={item.href}>
              {item.photo && <ProfileAvatar className={styles.photo} src={item.photo} name={item.detail} decorative />}
              <div>
                <span>{shortDate.format(new Date(item.start + 'T12:00'))}
                  {item.end !== item.start && <> – {shortDate.format(new Date(item.end + 'T12:00'))}</>} · {item.time || 'Horaire à confirmer'}</span>
                <strong>{item.title}</strong>
                <small>{item.detail} · {item.status}</small>
              </div>
              <ChevronRight size={18} aria-hidden />
            </Link>
          ))}
          {!visible.length && <p>{selected ? 'Aucune mission ce jour.' : offset ? 'Aucune mission cette semaine.' : 'Aucune date planifiée'}</p>}
        </div>
      </div>
    </section>
  );
}
