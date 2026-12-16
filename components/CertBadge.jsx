import { formatCheckedDate, isCertified } from '@/lib/restaurants';
import styles from './CertBadge.module.css';

// Two badges that differ in fill AND lightness, not colour alone.
// Certified: dark green fill, gold text. Unverified: light outline, grey text.
export default function CertBadge({ r, compact = false, certified, body, checkedAt }) {
  const ok = certified ?? isCertified(r);
  const certBody = body ?? r?.certBody;
  const checked = formatCheckedDate(checkedAt ?? r?.certCheckedAt);

  if (ok) {
    return (
      <span className={`${styles.badge} ${styles.certified}`}>
        <span className={styles.main}>
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Zabihah certified · {certBody}
        </span>
        {!compact && checked && <span className={styles.sub}>Checked {checked}</span>}
      </span>
    );
  }

  return (
    <span className={`${styles.badge} ${styles.unverified}`}>
      <span className={styles.main}>Halal · not yet verified</span>
      {!compact && <span className={styles.sub}>Ask the restaurant before ordering</span>}
    </span>
  );
}
