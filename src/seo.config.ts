// Search and AI-answer-engine settings for this app, written by MonstarX's SEO/GEO settings.
//
// Change them in Preview → SEO/GEO or through the authorized builder SEO tools, not here: every save replaces this file. The managed helper
// src/lib/monstarx/seo.ts turns them into the <head> of every page, /robots.txt, /sitemap.xml and /llms.txt.

import type { SeoConfig } from '@/lib/monstarx/seo'

export const seo: SeoConfig = {
  "siteUrl": "",
  "siteName": "MAC Sport Store",
  "defaultTitle": "MAC Sport Store",
  "titleTemplate": "%s · MAC Sport Store",
  "defaultDescription": "",
  "keywords": [],
  "locale": "en",
  "themeColor": "",
  "image": null,
  "imageAlt": "",
  "twitterSite": "",
  "twitterCard": "summary_large_image",
  "indexable": false,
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
      "path": "/account",
      "title": "Your Account & Orders"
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
      "path": "/sitemap.xml"
    },
    {
      "path": "/staff",
      "title": "Store Management"
    }
  ],
  "paths": [
    "/",
    "/account",
    "/cart",
    "/checkout",
    "/forgot-password",
    "/help",
    "/llms.txt",
    "/login",
    "/orders/$id",
    "/product/$slug",
    "/reset-password",
    "/robots.txt",
    "/shop",
    "/signup",
    "/sitemap.xml",
    "/staff"
  ],
  "privatePaths": [
    "/account",
    "/cart",
    "/checkout",
    "/orders/$id",
    "/product/$slug"
  ]
}

export default seo
