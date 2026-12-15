# OpenSEO attribution

The technical checks in `rules.js` are a JavaScript port of rules from
OpenSEO by Taha Hachana: https://github.com/TahaHachana/OpenSEO
(dual-licensed MIT / Apache-2.0). Rule codes, severity levels and length
thresholds follow `crates/openseo-core/src/rules`. Wording was rewritten for
restaurant owners.

`restaurant.js` (halal / local restaurant checks) and `fetchPage.js` are
original to this project. Add a city to `CITY_PROFILES` in `restaurant.js`
to roll the checker out to another city.
