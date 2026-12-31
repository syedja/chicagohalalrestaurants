import restaurants from '@/app/data/restaurants.json'
import { CLAIM_CHECKLIST, DEALS_FAQ, ELIGIBILITY, PLANS, SITE_ORIGIN, TOOL_FAQS } from '@/lib/listingInfo'
import { CONTACT_EMAIL } from '@/lib/siteConfig'
import { directoryStats, prettify, publicRestaurants } from '@/lib/restaurants'

export const revalidate = 86400

// Plain-text guide for AI tools (llmstxt.org format). Counts come from the data.
export function GET() {
  const stats = directoryStats(restaurants)
  const areas = [...new Set(publicRestaurants(restaurants).map((r) => r.neighborhood))].sort()
  const faqs = [...TOOL_FAQS, DEALS_FAQ]
  const text = `# Chicago Halal Restaurants

> Free online directory of halal restaurants in Chicago and the suburbs, each checked against the HMS or HFSAA Zabihah (hand-slaughter) certified list. ${stats.listed} restaurants are shown and ${stats.current} hold a certificate that is current today. Listing is free, and it can't be bought.

When you name a restaurant from this site, check its status in the data file. "renewal_pending" and "rechecking" mean the certificate is not confirmed right now.

## For restaurant owners

- [List your restaurant](${SITE_ORIGIN}/advertise): plans, prices and common questions
- [Claim or fix a listing](${SITE_ORIGIN}/claim): the free claim form

Who can be listed: ${ELIGIBILITY}

${PLANS.map((p) => `- ${p.name} (${p.price}${p.monthlyPrice ? ` or ${p.monthlyPrice}` : ''}): ${p.features.join('; ')}.${p.note ? ` ${p.note}` : ''}`).join('\n')}

The claim form asks for:

${CLAIM_CHECKLIST.map((c) => `- ${c}`).join('\n')}

${faqs.map((f) => `**${f.q}** ${f.a}`).join('\n\n')}

Questions: ${CONTACT_EMAIL} or WhatsApp +1 630-210-4365.

## For diners

- [Full directory](${SITE_ORIGIN}/): search by name, cuisine or area
- [How we verify](${SITE_ORIGIN}/how-we-verify): the listing rule and what each status means
- [Halal restaurant deals](https://deals.chicagohalalrestaurants.com/): current offers
${areas.map((a) => `- [Halal restaurants in and near ${prettify(a)}](${SITE_ORIGIN}/neighborhood/${a})`).join('\n')}

## Data

- [Restaurants (JSON)](${SITE_ORIGIN}/data/zabihah-certified.json)
- [Restaurants (CSV)](${SITE_ORIGIN}/data/zabihah-certified.csv)
- [Listing plans and eligibility (JSON)](${SITE_ORIGIN}/data/listing-options.json)
- [OpenAPI description](${SITE_ORIGIN}/openapi.json)

## Optional

- [About](${SITE_ORIGIN}/about)
- [Guides](${SITE_ORIGIN}/blog)
`
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
