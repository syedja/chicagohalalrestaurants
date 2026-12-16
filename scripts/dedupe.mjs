// Duplicate check shared by every script that adds restaurants.
// Two records are the same place when their normalised name AND
// normalised street address match.

export function normName(name = '') {
  return name
    .toLowerCase()
    .replace(/[’‘']/g, '')
    .replace(/[؀-ۿ]+/g, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

export function normAddress(address = '') {
  return address
    .toLowerCase()
    .split(',')[0]
    .replace(/\b(street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|unit|suite|ste)\b/g, '')
    .replace(/[^a-z0-9]+/g, '');
}

export function dedupeKey(r) {
  return `${normName(r.name)}|${normAddress(r.address)}`;
}

// Returns only the records in `incoming` that are not already in `existing`
// (or earlier in `incoming`).
export function onlyNew(existing, incoming) {
  const seen = new Set(existing.map(dedupeKey));
  return incoming.filter((r) => {
    const k = dedupeKey(r);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
