import restaurants from '@/app/data/restaurants.json';
import { RENEWAL_NOTICE, showRenewalNotice, todayInChicago } from '@/lib/restaurants';

// Short notice shown while HMS certificates are at or past their year-end date.
// It hides itself once no shown HMS listing is near or past its end date.
export default function RenewalNotice() {
  if (!showRenewalNotice(restaurants, todayInChicago())) return null;
  return (
    <p className="renewal-notice" role="note">
      {RENEWAL_NOTICE} <a href="/how-we-verify">What this means</a>
    </p>
  );
}
