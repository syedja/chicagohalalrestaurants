import { formatCheckedDate, isCertified } from '@/lib/restaurants';
import styles from './CertBadge.module.css';

// Badges differ in fill AND lightness, not colour alone.
// Certified: dark green fill, gold text. Rechecking and renewal pending: amber outline.
// Renewal pending never says "certified": the valid-through date has passed.
// Unverified: light outline, grey text (used only on the "Not listed yet" page).
export default function CertBadge({ r, compact = false, certified, rechecking = false, renewalPending = false, body, checkedAt, validThrough }) {
  const ok = certified ?? isCertified(r);
  const certBody = body ?? r?.certBody;
  const checked = formatCheckedDate(checkedAt ?? r?.certCheckedAt);
  const until = formatCheckedDate(validThrough ?? r?.certValidThrough);

  if (ok && renewalPending) {
    return (
      <span className={`${styles.badge} ${styles.rechecking}`}>
        <span className={styles.main}>{certBody} renewal pending</span>
        {!compact && until && <span className={styles.sub}>Certificate ended {until} · rechecking</span>}
      </span>
    );
  }

  if (ok && rechecking) {
    return (
      <span className={`${styles.badge} ${styles.rechecking}`}>
        <span className={styles.main}>Certification being rechecked · {certBody}</span>
        {!compact && checked && <span className={styles.sub}>Last confirmed {checked}</span>}
      </span>
    );
  }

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
      <span className={styles.main}>No certificate confirmed yet</span>
    </span>
  );
}
