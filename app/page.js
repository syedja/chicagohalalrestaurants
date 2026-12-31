import restaurants from './data/restaurants.json'
import RestaurantDirectory from '@/components/RestaurantDirectory'
import RenewalNotice from '@/components/RenewalNotice'
import { homepageSchema, jsonLd } from '@/app/lib/schema'
import { listingState, publicRestaurants, todayInChicago } from '@/lib/restaurants'

// Rebuild once a day so a certificate whose valid-through date has passed
// moves to "Renewal pending" without a code change.
export const revalidate = 86400

const listedCount = publicRestaurants(restaurants).length

export const metadata = {
  title: 'Chicago Halal Restaurants | Zabihah-certified (HMS and HFSAA) restaurants in Chicagoland',
  description: `${listedCount} halal restaurants across Chicagoland, each checked against the HMS or HFSAA Zabihah certified list, with the date we checked.`,
  alternates: { canonical: 'https://www.chicagohalalrestaurants.com/' },
}

export default function Home() {
  const today = todayInChicago()
  const listed = publicRestaurants(restaurants, today).map((r) => ({
    ...r,
    listingState: listingState(r, today),
  }))

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(homepageSchema({ restaurants: listed })) }} />
      <a
        className="deals-banner"
        href="https://deals.chicagohalalrestaurants.com/?utm_source=chicagohalalrestaurants&utm_medium=home_banner&utm_campaign=deals"
      >
        <strong>New:</strong> this week's deals at halal restaurants near you
        <span>See the deals →</span>
      </a>
      <RenewalNotice />
      <RestaurantDirectory restaurants={listed} />
    </>
  )
}
