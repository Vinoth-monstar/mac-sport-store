// Search and AI-answer-engine settings for this app, written by MonstarX's SEO/GEO settings.
//
// Change them in Preview → SEO/GEO or through the authorized builder SEO tools, not here: every save replaces this file. The managed helper
// src/lib/monstarx/seo.ts turns them into the <head> of every page, /robots.txt, /sitemap.xml and /llms.txt.

import type { SeoConfig } from '@/lib/monstarx/seo'

export const seo: SeoConfig = {
  "siteUrl": "https://mac-sport-store.monstarx.app",
  "siteName": "MAC Sport",
  "defaultTitle": "MAC Sport | Activewear & Sportswear in India",
  "titleTemplate": "%s | MAC Sport",
  "defaultDescription": "Discover MAC Sport activewear for men and women. Explore training T-shirts, trackpants, shorts, sets and accessories from Kumbakonam, Tamil Nadu.",
  "keywords": [
    "MAC Sport",
    "sportswear India",
    "activewear Kumbakonam",
    "training T-shirts",
    "trackpants",
    "training shorts",
    "women’s activewear"
  ],
  "locale": "en-IN",
  "themeColor": "#d95608",
  "image": null,
  "imageAlt": "",
  "twitterSite": "",
  "twitterCard": "summary_large_image",
  "indexable": true,
  "robots": {
    "mode": "allow",
    "disallow": [],
    "aiCrawlers": "allow",
    "custom": ""
  },
  "sitemap": {
    "enabled": true,
    "exclude": [],
    "extra": []
  },
  "llms": {
    "enabled": true,
    "summary": "",
    "notes": ""
  },
  "organization": {
    "name": "MAC Sport Store",
    "type": "Organization",
    "logo": null,
    "sameAs": [],
    "email": "",
    "phone": "",
    "address": ""
  },
  "verification": {
    "google": "",
    "bing": "",
    "yandex": "",
    "pinterest": ""
  },
  "faq": [],
  "pages": [
    {
      "path": "/",
      "title": "Performance Sportswear for Your Everyday Athlete"
    },
    {
      "path": "/about"
    },
    {
      "path": "/account",
      "title": "Your Account & Orders"
    },
    {
      "path": "/brand/$asset"
    },
    {
      "path": "/cart",
      "title": "Your Shopping Bag"
    },
    {
      "path": "/checkout",
      "title": "Secure Checkout"
    },
    {
      "path": "/contact"
    },
    {
      "path": "/favicon.ico"
    },
    {
      "path": "/forgot-password",
      "title": "Reset Your Password"
    },
    {
      "path": "/help",
      "title": "Shipping, Returns & Size Guide"
    },
    {
      "path": "/llms.txt"
    },
    {
      "path": "/login",
      "title": "Sign In"
    },
    {
      "path": "/orders/$id",
      "title": "Your Order"
    },
    {
      "path": "/policies/$page"
    },
    {
      "path": "/product/$slug",
      "title": "Performance Sportswear"
    },
    {
      "path": "/reset-password",
      "title": "Set a New Password"
    },
    {
      "path": "/robots.txt"
    },
    {
      "path": "/shop",
      "title": "Shop Performance Sportswear"
    },
    {
      "path": "/signup",
      "title": "Create Your Account"
    },
    {
      "path": "/site.webmanifest"
    },
    {
      "path": "/sitemap.xml"
    },
    {
      "path": "/staff",
      "title": "Store Management"
    },
    {
      "path": "/wishlist"
    }
  ],
  "paths": [
    "/",
    "/about",
    "/account",
    "/brand/$asset",
    "/cart",
    "/checkout",
    "/contact",
    "/favicon.ico",
    "/forgot-password",
    "/help",
    "/llms.txt",
    "/login",
    "/orders/$id",
    "/policies/$page",
    "/product/$slug",
    "/reset-password",
    "/robots.txt",
    "/shop",
    "/signup",
    "/site.webmanifest",
    "/sitemap.xml",
    "/staff",
    "/wishlist"
  ],
  "privatePaths": [
    "/",
    "/about",
    "/account",
    "/brand/$asset",
    "/cart",
    "/checkout",
    "/contact",
    "/favicon.ico",
    "/forgot-password",
    "/help",
    "/llms.txt",
    "/login",
    "/orders/$id",
    "/policies/$page",
    "/product/$slug",
    "/reset-password",
    "/robots.txt",
    "/shop",
    "/signup",
    "/site.webmanifest",
    "/sitemap.xml",
    "/staff",
    "/wishlist"
  ]
}

export default seo
