/**
 * src/services/MessageService.js - Unified Brand Persona & Sector Messaging Service
 */
const env = require('../config/env');
const { cleanName, getAddress, getCategory, getRating, getReviewsCount } = require('../utils/normalizer');

class MessageService {
  /**
   * Builds high-converting personalized template message based on sector
   */
  static buildFallbackMessage(lead, sector = 'general', caseStudy = null) {
    const rawName = lead.business_name || lead.raw_name || 'Client';
    const name = cleanName(rawName);
    const location = lead.locality || lead.address || 'Delhi NCR';
    const rating = lead.rating || '5.0';
    const website = env.SKYON_WEBSITE;

    const proofBlock = caseStudy && caseStudy.metrics
      ? `\n💡 *Real Benchmark Result:* Recently for a peer practice in Delhi NCR, this exact WhatsApp automation achieved *${caseStudy.metrics}*.\n`
      : '';

    if (sector === 'clinic') {
      return (
`Hello Dr. / Team at *${name}*, 👋

We noticed your outstanding *${rating}★ Google reputation* and patient dedication in ${location}. That high level of community trust is truly commendable!

Many leading dental clinics and healthcare practitioners across Delhi NCR are streamlining front-desk workload and growing patient footfall through intelligent WhatsApp automation.

At *SKYON IT SOLUTIONS*, we help clinics implement:

• *24/7 WhatsApp Patient Appointment Booking Bot* — Instant self-service booking, rescheduling & automated calendar slot reservation.
• *Dental Treatment Cost Estimator & Procedure Guide* — Instant transparent estimates for Invisible Aligners (Invisalign), Painless Root Canal (RCT), Dental Implants & Braces.
• *Google 5-Star Review Growth Booster* — Automatically invite happy patients after procedures to leave Google reviews and rank #1 locally.
• *Zero Commission Funnel* — Attract and retain patients directly without paying hefty per-patient commissions to Practo or third-party lead aggregators.
${proofBlock}
We've prepared a *Free 2-minute Interactive WhatsApp Clinic Appointment & Dental Treatment Bot Prototype* customized for *${name}*.

Would you be open to a quick 2-minute preview link on WhatsApp?

Warm regards,
Outreach Team | SKYON IT SOLUTIONS
🌐 ${website}`
      );
    }

    if (sector === 'realestate') {
      return (
`Hi Team at *${name}*,

We came across your esteemed property listings in ${location}. Your market presence and client reputation are impressive! 🏢

In high-intent real estate consultancy, capturing direct, verified buyers before they contact competitor brokers is essential.

At *SKYON IT SOLUTIONS*, we provide dedicated digital tools built specifically for real estate firms:

• *Instant WhatsApp Floorplan & Brochure Delivery Bot* — Instantly send 2/3/4 BHK floorplans, price sheets & payment schedules directly to buyers 24/7.
• *Automated Site-Visit Booking & Lead Qualification* — Qualify buyer budget, preferred locality, and schedule on-site walkthroughs automatically.
• *Direct Buyer Portal* — Stop paying high commission splits on 99acres and Magicbricks by capturing verified direct buyer inquiries.

We have a *Free 2-minute Interactive Sample Property & Floorplan Showcase Prototype* ready for *${name}*.

Would you like to take a quick look?

Best regards,
SKYON IT SOLUTIONS
🌐 ${website}`
      );
    }

    if (sector === 'jewellery') {
      return (
`Dear *${name}* Team,

We have been admiring your exquisite jewellery collections and prestigious presence in ${location}. 💎✨

Discerning bridal and fine jewellery buyers increasingly research designs, gold rates, and diamond certificates on their mobile screens before visiting the showroom.

At *SKYON IT SOLUTIONS*, we empower luxury jewelers with:

• *Ultra-Luxury Mobile Digital Lookbook* — Showcase heritage bridal polki, solitaire sets, and lightweight daily-wear with high-res zoom.
• *Instant WhatsApp Certificate & Spec Delivery Bot* — Instantly deliver IGI/GIA certificate details and purity specs to customers.
• *Live Daily Gold (22K/24K) Rate Ticker* — Automatic daily rate updates on website and WhatsApp.
${proofBlock}
We've created a *Free 2-minute Interactive Digital Lookbook & WhatsApp Showcase Prototype* customized for *${name}*.

May we share the sample preview link here?

Warm regards,
SKYON IT SOLUTIONS
🌐 ${website}`
      );
    }

    if (sector === 'salon_spa') {
      return (
`Hello Team *${name}*, 👋

We noticed your impressive *${rating}★ Google rating* and chic salon presence in ${location}! 💇✨

In premium salon & wellness care, weekend walk-in rushes and front-desk phone calls often lead to missed inquiries and appointment no-shows.

At *SKYON IT SOLUTIONS*, we help leading salons & spas implement:

• *24/7 WhatsApp Appointment Booking & Stylist Slot Reservation Bot* — Clients select their preferred stylist, service, date & time slot directly on WhatsApp.
• *Bridal, Facial & Hair Package Price Estimator Bot* — Instant transparent package pricing for Balayage, Keratin, HydraFacials & Bridal Makeovers.
• *Google 5-Star Review Booster* — Automatically invite happy clients to leave Google reviews right after their appointment to rank #1 locally.
• *Automated Appointment Reminders* — Reduce no-shows by up to 60% with polite automated 2-hour WhatsApp reminder pings.
${proofBlock}
We've prepared a *Free 2-minute Interactive WhatsApp Salon Appointment & Package Estimator Bot Prototype* customized for *${name}*.

Would you like to take a quick look?

Warm regards,
Outreach Team | SKYON IT SOLUTIONS
🌐 ${website}`
      );
    }

    if (sector === 'fitness') {
      return (
`Hey Team *${name}*, 💪

We've been admiring your high-energy fitness community and top-tier *${rating}★ rating* in ${location}! 🏋️🔥

For premier fitness clubs and gyms, converting social media interest and nearby walk-ins into long-term active memberships requires instant, friction-free engagement.

At *SKYON IT SOLUTIONS*, we equip fitness centers with:

• *Instant WhatsApp Free 1-Day Trial Pass Bot* — Automatically issue digital trial pass QR codes to local fitness enthusiasts within 5 seconds.
• *Membership Plan & Personal Training Fee Guide* — Instant transparent fee breakdown for Monthly/Quarterly/Annual gym plans & PT packages.
• *Automated Renewal & Attendance Motivation Broadcasts* — Boost member retention with automated expiration reminders and workout check-ins.
• *Google Maps SEO Booster* — Rank #1 when people search "gym near me" in ${location}.
${proofBlock}
We've built a *Free 2-minute Interactive WhatsApp Gym Trial Pass & Membership Bot Prototype* tailored for *${name}*.

Would you be open to checking out the live 2-minute preview?

Best regards,
SKYON IT SOLUTIONS
🌐 ${website}`
      );
    }

    // Default General Business Template
    return (
`Hello Team *${name}*, 👋

We came across your highly-rated business in ${location} and were genuinely impressed by your client ratings! 🌟

At *SKYON IT SOLUTIONS*, we help local leaders convert digital interest into paying customers:

• *24/7 WhatsApp Customer Inquiry & Qualification Bot*
• *High-Performance Mobile Business Website & Digital Catalog*
• *Google Maps SEO Booster* to rank #1 in your locality

We've built a *Free 2-minute Interactive WhatsApp Bot Prototype* specifically for *${name}*.

Would you be open to checking out the live demo link?

Best regards,
SKYON IT SOLUTIONS
🌐 ${website}`
    );
  }

  static getSectorInstructions(sector) {
    if (sector === 'clinic') {
      return `
SECTOR: Dental Clinics, Doctors, Dermatologists & Healthcare Practitioners.
COMMON TREATMENTS & INQUIRIES: Invisible Aligners/Invisalign, Painless Root Canal (RCT), Dental Implants, Cosmetic Smile Makeovers, Teeth Whitening, Braces, Pediatric Dental.
SKYON SOLUTIONS FOR CLINICS:
- 24/7 WhatsApp Automated Patient Appointment Booking & Rescheduling Bot
- Interactive Dental Treatment Cost Estimator & Procedure Guide Bot (Invisalign, Implants, Root Canal, Braces)
- Automated Patient Consultation Reminders & Post-Procedure Check-up Broadcasts
- Google 5-Star Review Growth Booster (Automatically invite happy patients to leave 5-star Google reviews to rank #1 locally)
- Direct Patient Funnel (Help doctors stop paying hefty per-patient commissions to Practo or third-party lead brokers)
- Free 2-minute Interactive WhatsApp Clinic Appointment & Dental Treatment Bot Prototype.
`;
    } else if (sector === 'realestate') {
      return `
SECTOR: Real Estate Consultancy, Builders, Commercial/Residential Brokers, and Property Firms.
SKYON SOLUTIONS FOR REAL ESTATE:
- Dedicated Real Estate Listings & Inventory Website (Localities, BHKs, Budget & Specification Filters)
- WhatsApp Instant Floorplan, Brochure & Specification Sheet Delivery Bot
- WhatsApp Automated 24/7 Site-Visit Scheduling & Lead Qualification Bot
- Stop commission splits on 99acres/Magicbricks by capturing direct verified buyer/tenant inquiries.
- Free 2-minute Sample Property / Inventory Showcase Prototype.
`;
    } else if (sector === 'jewellery') {
      return `
SECTOR: Jewellery Showrooms, Heritage Bridal Houses, Diamond Studios, Silver & Fashion Jewellery.
SKYON SOLUTIONS FOR JEWELLERY:
- Ultra-Luxury Digital Bridal Lookbook & Showcase (High-Res Zoom, 360° Videos, Weight & Karat Details)
- Instant WhatsApp Diamond Certificate & Spec Delivery Bot (Auto-fetch by IGI/GIA Certificate No.)
- Interactive Diamond Price Calculator (Live comparison: Lab-Grown vs Mined Diamond Savings)
- Live Daily Gold (22K/24K) & Silver Rate Ticker Widget for Website & WhatsApp
- Direct WhatsApp Quick Cart & Instant Order Bot
- Free 2-minute Sample Digital Lookbook or Mobile Catalog Prototype.
`;
    } else if (sector === 'salon_spa') {
      return `
SECTOR: Premium Salons, Luxury Spas, Hair Studios, Beauty Parlours & Makeup Artists.
COMMON SERVICES: Hair Styling/Coloring/Keratin, HydraFacials, Bridal & Pre-Bridal Packages, Body Spa, Nail Art.
SKYON SOLUTIONS FOR SALONS & SPAS:
- 24/7 WhatsApp Automated Stylist & Slot Appointment Booking Bot
- Interactive Bridal & Hair Treatment Package Cost Estimator
- Automated Post-Service Google 5-Star Review Booster
- Pre-Appointment WhatsApp Reminders to reduce no-shows by 60%
- Free 2-minute Interactive WhatsApp Salon Appointment & Package Bot Prototype.
`;
    } else if (sector === 'fitness') {
      return `
SECTOR: Gyms, Fitness Clubs, Crossfit Boxes, Yoga Studios & Personal Training Centers.
COMMON INQUIRIES: Free Trial Pass, Membership Plans (Monthly/Annual), Personal Training (PT) Packages, Facility Timings.
SKYON SOLUTIONS FOR FITNESS:
- Instant WhatsApp Free 1-Day Trial Pass Delivery Bot (issues digital QR pass)
- Interactive Membership Plans & Personal Training Cost Guide Bot
- Automated Membership Expiry Renewal Reminders & Retention Campaigns
- Google Maps Local SEO Booster to rank #1 for "gym near me"
- Free 2-minute Interactive WhatsApp Fitness Trial Pass & Membership Bot Prototype.
`;
    }
    return `
SECTOR: Professional B2B Services, Retailers, Agencies & Local Businesses.
SKYON SOLUTIONS:
- Custom High-Performance Business Website & Digital Catalog
- 24/7 WhatsApp Automated Inquiry & Lead Qualification Bot
- Google Maps & Local SEO Setup to rank #1 in the area
- Free 2-minute WhatsApp Bot & Mobile Website Prototype.
`;
  }
}

module.exports = MessageService;
