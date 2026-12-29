import restaurants from './data/restaurants.json'
import RestaurantDirectory from '@/components/RestaurantDirectory'
import { homepageSchema } from '@/app/lib/schema'
import { listingState, prettify, publicRestaurants, todayInChicago } from '@/lib/restaurants'

// Rebuild once a day so a certificate whose valid-through date has passed
// moves to "Certification being rechecked" without a code change.
export const revalidate = 86400

const listedCount = publicRestaurants(restaurants).length

export const metadata = {
  // Under 60 characters and led by the main search words.
  title: 'Halal Restaurants in Chicago | HMS & HFSAA Certified',
  description: `${listedCount} Zabihah-certified halal restaurants across Chicagoland, each matched to the HMS or HFSAA certifier record with the date we checked.`,
  alternates: { canonical: 'https://www.chicagohalalrestaurants.com/' },
}

export default function Home() {
  const today = todayInChicago()
  const listed = publicRestaurants(restaurants, today).map((r) => ({
    ...r,
    listingState: listingState(r, today),
  }))
  const schemas = homepageSchema({ totalRestaurants: listed.length })
  // Links to every area page, biggest first, so visitors and search engines
  // can reach them from the homepage.
  const areaCounts = {}
  for (const r of listed) areaCounts[r.neighborhood] = (areaCounts[r.neighborhood] || 0) + 1
  const areas = Object.entries(areaCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([slug, count]) => ({ slug, count, label: slug === 'chicago' ? 'Chicago (other)' : prettify(slug) }))

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schemas) }}
      />
      <a
        className="deals-banner"
        href="https://deals.chicagohalalrestaurants.com/?utm_source=chicagohalalrestaurants&utm_medium=home_banner&utm_campaign=deals"
      >
        <strong>New:</strong> this week's deals at halal restaurants near you
        <span>See the deals →</span>
      </a>
      <RestaurantDirectory restaurants={listed} areas={areas} />
    </>
  )
}
