// Owner-facing facts about listing on the site, in one place. Used by
// /advertise, /claim, /llms.txt, /data/listing-options.json and /openapi.json,
// so people and AI tools always read the same answer.
//
// Keep these true to how the site works today. If an integration is ever
// added, change TOOL_FAQS first.
import { PRICE_FEATURED, PRICE_PREMIUM, FOUNDING_PARTNER_NOTE } from '@/lib/siteConfig';

export const SITE_ORIGIN = 'https://www.chicagohalalrestaurants.com';

export const ELIGIBILITY =
  'Restaurants in Chicago and the suburbs that hold a current Zabihah certificate from HMS (Halal Monitoring Services) or HFSAA (Halal Food Standards Alliance of America). We match the certificate to the certifier\'s own record before listing.';

export const PLANS = [
  {
    name: 'Free',
    price: '$0',
    priceUsd: 0,
    features: [
      'Zabihah certified badge once we confirm your certificate',
      'Listed in the searchable directory',
      'Name, cuisine & neighborhood shown',
    ],
  },
  {
    name: 'Featured',
    price: PRICE_FEATURED,
    note: FOUNDING_PARTNER_NOTE,
    features: [
      'Everything in Free',
      'Highlighted card styling in the directory',
      'Priority placement within your cuisine',
    ],
  },
  {
    name: 'Premium',
    price: PRICE_PREMIUM,
    features: [
      'Everything in Featured',
      'Dedicated page at chicagohalalrestaurants.com/yourrestaurantname',
      'Full menu, photo gallery & hours',
      'Website, socials & directions links',
    ],
  },
];

// What the claim form asks for, in order. Mirrors the Tally form (checked Dec 30, 2026).
export const CLAIM_CHECKLIST = [
  'Restaurant name and address',
  'Your name, and whether you are the owner or a manager',
  'A phone number and an email address',
  'What you need: claim a restaurant, fix details, or add a new restaurant',
  'Your halal certifying body (HMS or HFSAA)',
  'A short note. It is required, so write “none” if you have nothing to add',
];

export const TOOL_FAQS = [
  {
    q: 'Does my listing connect to my POS, online ordering or Google Business Profile?',
    a: 'No. A listing does not sync with POS systems (such as Toast, Square or Clover), ordering apps (such as DoorDash, Uber Eats or Grubhub) or Google Business Profile. You don\'t need any of them to be listed, and nothing has to be installed. Send us changes with the claim form and we update the listing by hand. A Premium page also links to your website and social profiles.',
  },
];

// From the owner section of deals.chicagohalalrestaurants.com (checked Dec 30, 2026).
export const DEALS_FAQ = {
  q: 'Can I post deals for my restaurant?',
  a: 'Yes, for free, if your restaurant is HMS or HFSAA certified. Send us the deal, its price, the days it runs and when it ends, and we add it to deals.chicagohalalrestaurants.com.',
};
