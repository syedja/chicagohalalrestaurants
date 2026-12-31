import { SITE_ORIGIN } from '@/lib/listingInfo'
import { CONTACT_EMAIL } from '@/lib/siteConfig'

export const dynamic = 'force-static'

const ok = (description, properties) => ({
  200: { description, content: { 'application/json': { schema: { type: 'object', properties } } } },
})
const str = { type: 'string' }
const strList = { type: 'array', items: str }

// OpenAPI description of the site's public, read-only data files.
// Also served at /.well-known/openapi.json.
export function GET() {
  return Response.json({
    openapi: '3.1.0',
    info: {
      title: 'Chicago Halal Restaurants public data',
      version: '1.0.0',
      description: 'Read-only data: Chicagoland restaurants checked against the HMS and HFSAA Zabihah certified lists, and how owners get listed. Claims are not accepted here; owners use the form at /claim.',
      contact: { email: CONTACT_EMAIL, url: `${SITE_ORIGIN}/about` },
    },
    servers: [{ url: SITE_ORIGIN }],
    paths: {
      '/data/zabihah-certified.json': {
        get: {
          operationId: 'listRestaurants',
          summary: 'Every listed restaurant with its certifier, status and check date',
          description: 'Check "status" before calling a restaurant certified. "listed" is current; "renewal_pending" and "rechecking" are not confirmed right now.',
          responses: ok('Listed restaurants', {
            source: str,
            rule: str,
            count: { type: 'integer' },
            restaurants: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: str,
                  address: str,
                  town: str,
                  status: { type: 'string', enum: ['listed', 'renewal_pending', 'rechecking'] },
                  certifier: { type: 'string', enum: ['HMS', 'HFSAA'] },
                  certificate_number: str,
                  valid_through: str,
                  certified_meats: { type: ['array', 'null'], items: str },
                  also_certified_by: strList,
                  last_verified: str,
                  evidence_url: str,
                },
              },
            },
          }),
        },
      },
      '/data/listing-options.json': {
        get: {
          operationId: 'getListingOptions',
          summary: 'Listing plans and prices, who is eligible, and how an owner claims a listing',
          responses: ok('Listing options', {
            source: str,
            eligibility: str,
            plans: {
              type: 'array',
              items: {
                type: 'object',
                properties: { name: str, price: str, monthly_price: { type: ['string', 'null'] }, note: { type: ['string', 'null'] }, features: strList },
              },
            },
            how_to_claim: {
              type: 'object',
              properties: { url: str, form_asks_for: strList, email: str, review: str },
            },
            works_with_other_tools: {
              type: 'array',
              items: { type: 'object', properties: { question: str, answer: str } },
            },
          }),
        },
      },
    },
  })
}
