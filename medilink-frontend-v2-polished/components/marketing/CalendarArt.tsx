import { CheckIcon } from '@phosphor-icons/react/dist/ssr/Check';
import styles from './EditorialArt.module.css';

export function CalendarArt() {
  return (
    <div className={`${styles.art} ${styles.calendarArt}`} aria-hidden="true">
      <div className={styles.calendar}>
        <div className={styles.binders} />
        {Array.from({ length: 15 }, (_, index) => <span key={index} />)}
      </div>
      <div className={styles.confirmed}><CheckIcon weight="bold" /></div>
    </div>
  );
}
