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
  "image": "/brand/mac-sport-og.png",
  "imageAlt": "MAC Sport orange logo with “More than a workout” and activewear for men and women on a charcoal background.",
  "twitterSite": "",
  "twitterCard": "summary_large_image",
  "indexable": true,
  "robots": {
    "mode": "allow",
    "disallow": [
      "/account",
      "/cart",
      "/checkout",
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/orders/",
      "/staff",
      "/wishlist",
      "/api/",
      "/_serverFn/"
    ],
    "aiCrawlers": "allow",
    "custom": ""
  },
  "sitemap": {
    "enabled": true,
    "exclude": [
      "/account",
      "/cart",
      "/checkout",
      "/login",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/orders/$id",
      "/staff",
      "/wishlist",
      "/brand/$asset",
      "/favicon.ico",
      "/site.webmanifest",
      "/policies/$page"
    ],
    "extra": [
      "/product/aerodry-training-tee",
      "/product/stride-performance-trackpants",
      "/product/flex-training-shorts",
      "/product/motion-training-set",
      "/product/everyday-performance-cap",
      "/product/cushioned-crew-socks"
    ]
  },
  "llms": {
    "enabled": true,
    "summary": "MAC Sport is an Indian sportswear store based in Kumbakonam, Tamil Nadu. Its online collection includes training T-shirts, trackpants, shorts, sets and accessories for men and women. Product pages show available sizes, prices in Indian rupees and product-specific details. Browse the collection and add available sizes to the cart without signing in; sign-in is required when proceeding to checkout.",
    "notes": "Official website: https://mac-sport-store.monstarx.app\nOfficial Instagram: https://www.instagram.com/macsport.in/\nStore: 9A, Sarangapani South Street, opposite Seematti Car Parking, Valayapettai Agraharam, Kumbakonam, Tamil Nadu 612001, India.\nContact: info@macsport.in | +91 74491 11811.\nDelivery addresses are in India. Check current prices, stock, delivery charges and policies on the website. Do not infer measurements, return windows, certifications, ratings or payment availability.\nProduct links:\n- [AeroDry Training Tee](/product/aerodry-training-tee)\n- [Stride Performance Trackpants](/product/stride-performance-trackpants)\n- [Flex Training Shorts](/product/flex-training-shorts)\n- [Motion Training Set](/product/motion-training-set)\n- [Everyday Performance Cap](/product/everyday-performance-cap)\n- [Cushioned Crew Socks](/product/cushioned-crew-socks)"
  },
  "organization": {
    "name": "MAC Sport",
    "type": "Store",
    "logo": "/brand/mac-sport-logo.png",
    "sameAs": [
      "https://www.instagram.com/macsport.in/"
    ],
    "email": "info@macsport.in",
    "phone": "+917449111811",
    "address": "9A, Sarangapani South Street, opposite Seematti Car Parking, Valayapettai Agraharam, Kumbakonam, Tamil Nadu 612001, India"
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
      "title": "Activewear & Sportswear in India",
      "description": "Discover MAC Sport activewear for men and women. Explore training T-shirts, trackpants, shorts, sets and accessories from Kumbakonam, Tamil Nadu.",
      "changefreq": "weekly",
      "priority": 1,
      "summary": "MAC Sport is a sportswear store based in Kumbakonam, Tamil Nadu, India. Its online collection includes T-shirts, trackpants, shorts, sets and accessories for men and women."
    },
    {
      "path": "/about",
      "title": "About MAC Sport",
      "description": "Meet MAC Sport, a sportswear store in Kumbakonam, Tamil Nadu. Explore activewear essentials for training and everyday movement.",
      "changefreq": "monthly",
      "priority": 0.6,
      "summary": "MAC Sport offers activewear essentials for men and women from Kumbakonam, Tamil Nadu, India. Browse its online collection of tees, trackpants, shorts, sets and accessories."
    },
    {
      "path": "/account",
      "title": "Your Account & Orders",
      "noindex": true
    },
    {
      "path": "/brand/$asset",
      "noindex": true
    },
    {
      "path": "/cart",
      "title": "Your Shopping Bag",
      "noindex": true
    },
    {
      "path": "/checkout",
      "title": "Secure Checkout",
      "noindex": true
    },
    {
      "path": "/contact",
      "title": "Contact MAC Sport in Kumbakonam",
      "description": "Contact MAC Sport in Kumbakonam, Tamil Nadu for product, fit and order enquiries. Find the store address, phone, email and official Instagram.",
      "changefreq": "monthly",
      "priority": 0.6,
      "summary": "MAC Sport is at 9A, Sarangapani South Street, Kumbakonam, Tamil Nadu 612001, India. Contact info@macsport.in or +91 74491 11811 for product and order enquiries."
    },
    {
      "path": "/favicon.ico",
      "noindex": true
    },
    {
      "path": "/forgot-password",
      "title": "Reset Your Password",
      "noindex": true
    },
    {
      "path": "/help",
      "title": "Shopping Help & Size Guide",
      "description": "Get help with MAC Sport sizes, care, guest carts and order tracking. Read the current delivery and returns information or contact the store for assistance.",
      "changefreq": "monthly",
      "priority": 0.6,
      "faq": [
        {
          "q": "Can I add products without an account?",
          "a": "Yes. Select an available size and add products to your shopping bag without signing in. Sign in when you proceed to checkout; your guest cart is carried into your account."
        },
        {
          "q": "Where is MAC Sport based?",
          "a": "MAC Sport is at 9A, Sarangapani South Street, opposite Seematti Car Parking, Valayapettai Agraharam, Kumbakonam, Tamil Nadu 612001, India."
        },
        {
          "q": "How do I find my size?",
          "a": "Choose an in-stock size on the product page. Product-specific fit and size notes appear under Size & fit when available. For measurements that are not listed, contact us before ordering."
        }
      ],
      "summary": "MAC Sport provides available sizes and product-specific fit notes on each product page. Shoppers can add items without an account and sign in when proceeding to checkout."
    },
    {
      "path": "/llms.txt"
    },
    {
      "path": "/login",
      "title": "Sign In",
      "noindex": true
    },
    {
      "path": "/orders/$id",
      "title": "Your Order",
      "noindex": true
    },
    {
      "path": "/policies/$page",
      "noindex": true
    },
    {
      "path": "/product/$slug",
      "title": "Sportswear & Activewear",
      "description": "Explore MAC Sport activewear with product details, available sizes, colours and care information. Choose an in-stock size and add it to your bag.",
      "changefreq": "weekly",
      "priority": 0.8,
      "summary": "MAC Sport product pages show available sizes, product information, care notes and approved customer reviews when available. Select an in-stock size to add a product to your cart."
    },
    {
      "path": "/reset-password",
      "title": "Set a New Password",
      "noindex": true
    },
    {
      "path": "/robots.txt"
    },
    {
      "path": "/shop",
      "title": "Shop Activewear for Men & Women",
      "description": "Shop MAC Sport T-shirts, trackpants, shorts, sets and accessories. Filter by category, size, colour and price, and add available sizes straight to your bag.",
      "changefreq": "weekly",
      "priority": 0.9,
      "summary": "Browse MAC Sport activewear by category, audience, size, colour and price. Shoppers can select an available size and add products to their cart without signing in."
    },
    {
      "path": "/signup",
      "title": "Create Your Account",
      "noindex": true
    },
    {
      "path": "/site.webmanifest",
      "noindex": true
    },
    {
      "path": "/sitemap.xml"
    },
    {
      "path": "/staff",
      "title": "Store Management",
      "noindex": true
    },
    {
      "path": "/wishlist",
      "noindex": true
    },
    {
      "path": "/product/aerodry-training-tee",
      "title": "AeroDry Training Tee",
      "description": "Explore the MAC Sport AeroDry Training Tee: lightweight stretch fabric, flatlock seams and an athletic fit. View available sizes and product details.",
      "changefreq": "weekly",
      "priority": 0.8,
      "summary": "Explore the MAC Sport AeroDry Training Tee: lightweight stretch fabric, flatlock seams and an athletic fit. View available sizes and product details."
    },
    {
      "path": "/product/stride-performance-trackpants",
      "title": "Stride Performance Trackpants",
      "description": "Explore MAC Sport Stride Performance Trackpants with a tapered fit, stretch fabric, elasticated waist and zip pocket. Check available sizes and details.",
      "changefreq": "weekly",
      "priority": 0.8,
      "summary": "Explore MAC Sport Stride Performance Trackpants with a tapered fit, stretch fabric, elasticated waist and zip pocket. Check available sizes and details."
    },
    {
      "path": "/product/flex-training-shorts",
      "title": "Flex Training Shorts",
      "description": "Explore MAC Sport Flex Training Shorts with a seven-inch inseam, adjustable waistband and zip pockets. View product details and available sizes.",
      "changefreq": "weekly",
      "priority": 0.8,
      "summary": "Explore MAC Sport Flex Training Shorts with a seven-inch inseam, adjustable waistband and zip pockets. View product details and available sizes."
    },
    {
      "path": "/product/motion-training-set",
      "title": "Motion Training Set for Women",
      "description": "Explore the MAC Sport Motion Training Set for women: racerback bra and high-rise leggings in stretch fabric. Check available sizes and care notes.",
      "changefreq": "weekly",
      "priority": 0.8,
      "summary": "Explore the MAC Sport Motion Training Set for women: racerback bra and high-rise leggings in stretch fabric. Check available sizes and care notes."
    },
    {
      "path": "/product/everyday-performance-cap",
      "title": "Everyday Performance Cap",
      "description": "Explore the MAC Sport Everyday Performance Cap with breathable panels, curved brim and adjustable back strap. View details and current availability.",
      "changefreq": "weekly",
      "priority": 0.8,
      "summary": "Explore the MAC Sport Everyday Performance Cap with breathable panels, curved brim and adjustable back strap. View details and current availability."
    },
    {
      "path": "/product/cushioned-crew-socks",
      "title": "Cushioned Crew Socks",
      "description": "Explore MAC Sport Cushioned Crew Socks with cushioned soles, rib-knit uppers and arch support. One pair in UK sizes 6–10. View product details.",
      "changefreq": "weekly",
      "priority": 0.8,
      "summary": "Explore MAC Sport Cushioned Crew Socks with cushioned soles, rib-knit uppers and arch support. One pair in UK sizes 6–10. View product details."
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
    "/account",
    "/checkout",
    "/contact",
    "/orders/$id",
    "/product/$slug",
    "/shop",
    "/staff",
    "/wishlist"
  ]
}

export default seo
