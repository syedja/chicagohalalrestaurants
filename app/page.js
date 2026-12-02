import restaurants from './data/restaurants.json'
import RestaurantDirectory from '@/components/RestaurantDirectory'

export const metadata = {
  title: 'Chicago Halal Restaurants | Every Zabihah Halal Spot, One Page',
  description: 'Search all Zabihah halal restaurants in Chicago and the suburbs by name or cuisine, all on one page.',
}

export default function Home() {
  return (
    <>
      <a
        className="deals-banner"
        href="https://deals.chicagohalalrestaurants.com/?utm_source=chicagohalalrestaurants&utm_medium=home_banner&utm_campaign=deals"
      >
        <strong>New:</strong> this week’s deals at Zabihah-certified halal restaurants
        <span>See the deals →</span>
      </a>
      <RestaurantDirectory restaurants={restaurants} />
    </>
  )
}
