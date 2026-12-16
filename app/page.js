import restaurants from './data/restaurants.json'
import RestaurantDirectory from '@/components/RestaurantDirectory'

export const metadata = {
  title: 'Chicago Halal Restaurants | Zabihah-certified and halal food in Chicagoland',
  description: `Search ${restaurants.length} halal restaurants across Chicagoland by name, cuisine or area. Zabihah badges appear only after we confirm the certificate with the certifier.`,
  alternates: { canonical: 'https://www.chicagohalalrestaurants.com/' },
}

export default function Home() {
  return (
    <>
      <a
        className="deals-banner"
        href="https://deals.chicagohalalrestaurants.com/?utm_source=chicagohalalrestaurants&utm_medium=home_banner&utm_campaign=deals"
      >
        <strong>New:</strong> this week's deals at halal restaurants near you
        <span>See the deals →</span>
      </a>
      <RestaurantDirectory restaurants={restaurants} />
    </>
  )
}
