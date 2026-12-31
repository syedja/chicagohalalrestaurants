import type { MetadataRoute } from 'next'

// Tells Google and AI crawlers what to read and where the sitemap is.
// API routes and the signed-in studio area are not useful in search.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/studio/'],
    },
    sitemap: 'https://www.chicagohalalrestaurants.com/sitemap.xml',
    host: 'https://www.chicagohalalrestaurants.com',
  }
}
