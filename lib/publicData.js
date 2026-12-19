// Public, read-only data file of certified listings, so people and AI tools can
// cite the list. Holds only facts matched to a certifier record.
import { listingState, publicRestaurants, todayInChicago } from '@/lib/restaurants';

export function publicDataRows(all) {
  const today = todayInChicago();
  return publicRestaurants(all, today).map((r) => ({
    name: r.name,
    address: r.address,
    town: r.town ?? '',
    status: listingState(r, today),
    certifier: r.certBody,
    certificate_number: r.certNumber ?? '',
    valid_through: r.certValidThrough ?? '',
    certified_meats: Array.isArray(r.certMeats) ? r.certMeats : null,
    also_certified_by: (r.alsoCertifiedBy ?? []).map((a) => a.certBody),
    last_verified: r.certCheckedAt,
    evidence_url: r.certEvidenceUrl ?? '',
  }));
}
