import restaurants from './data/restaurants.json'
import RestaurantDirectory from '@/components/RestaurantDirectory'
import { homepageSchema } from '@/app/lib/schema'
import { listingState, publicRestaurants, todayInChicago } from '@/lib/restaurants'

// Rebuild once a day so a certificate whose valid-through date has passed
// moves to "Certification being rechecked" without a code change.
export const revalidate = 86400

const listedCount = publicRestaurants(restaurants).length

export const metadata = {
  title: 'Chicago Halal Restaurants | Zabihah-certified (HMS and HFSAA) restaurants in Chicagoland',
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
      <RestaurantDirectory restaurants={listed} />
    </>
  )
}
