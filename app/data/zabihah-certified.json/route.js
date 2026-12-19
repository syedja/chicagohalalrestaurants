import restaurants from '@/app/data/restaurants.json'
import { publicDataRows } from '@/lib/publicData'

export const revalidate = 86400

export function GET() {
  const rows = publicDataRows(restaurants)
  return Response.json({
    source: 'https://www.chicagohalalrestaurants.com/how-we-verify',
    rule: 'Listed only with a current HMS or HFSAA Zabihah certificate matched to the certifier record.',
    count: rows.length,
    restaurants: rows,
  })
}
