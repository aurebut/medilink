import { HospitalIcon } from '@phosphor-icons/react/dist/ssr/Hospital';
import { StethoscopeIcon } from '@phosphor-icons/react/dist/ssr/Stethoscope';
import { HandshakeIcon } from '@phosphor-icons/react/dist/ssr/Handshake';
import { MelyMark } from '@/components/MelyBrand';
import styles from './EditorialArt.module.css';

function Badge({ practice }: { practice?: boolean }) {
  const Icon = practice ? HospitalIcon : StethoscopeIcon;
  return (
    <div className={practice ? styles.practice : styles.doctor}>
      <div className={styles.slot} />
      <Icon weight="duotone" />
      <div className={styles.lines} />
      <div className={styles.barcode} />
    </div>
  );
}

export function MatchArt() {
  return (
    <div className={styles.art} aria-hidden="true">
      <div className={styles.pair}>
        <Badge />
        <Badge practice />
        <div className={styles.seal}><HandshakeIcon weight="duotone" /></div>
      </div>
    </div>
  );
}

export function NotebookArt() {
  return (
    <div className={styles.art} aria-hidden="true">
      <div className={styles.notebook}>
        <div className={styles.ribbon} />
        <div className={styles.cover}>
          <MelyMark />
          <div className={styles.elastic} />
        </div>
      </div>
      <div className={styles.pen}><span /></div>
    </div>
  );
}
