// Everything public is open to search engines and AI assistants. Brave's
// crawler has no user agent of its own and follows whatever Googlebot may
// read, so don't add rules that narrow Googlebot.
export default function robots() {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: 'https://www.chicagohalalrestaurants.com/sitemap.xml',
  }
}
