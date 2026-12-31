import { CLAIM_CHECKLIST, ELIGIBILITY, PLANS, SITE_ORIGIN, TOOL_FAQS } from '@/lib/listingInfo'
import { CONTACT_EMAIL } from '@/lib/siteConfig'

export const dynamic = 'force-static'

// Read-only: what a listing costs, who can have one and how to claim it.
export function GET() {
  return Response.json({
    source: `${SITE_ORIGIN}/advertise`,
    eligibility: ELIGIBILITY,
    plans: PLANS.map(({ name, price, monthlyPrice, note, features }) => ({
      name, price, monthly_price: monthlyPrice ?? null, note: note ?? null, features,
    })),
    how_to_claim: {
      url: `${SITE_ORIGIN}/claim`,
      form_asks_for: CLAIM_CHECKLIST,
      email: CONTACT_EMAIL,
      review: 'A person checks every claim against the certifier record before a listing changes.',
    },
    works_with_other_tools: TOOL_FAQS.map(({ q, a }) => ({ question: q, answer: a })),
  })
}
