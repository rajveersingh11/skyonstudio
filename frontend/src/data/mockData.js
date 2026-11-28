/**
 * Real Data Models & Schemas for SKYON WhatsApp Studio
 * Senders, Leads, and Inbox initialize clean and hydrate from SQLite & WhatsAppService.
 */

export const INITIAL_LEADS = [];

export const INITIAL_SENDERS = [];

export const INITIAL_INBOX_THREADS = [];

export const INITIAL_METRICS = {
  ingested: 0,
  cleaned: 0,
  removed_duplicates: 0,
  researched: 0,
  messages_drafted: 0,
  approved_for_sending: 0,
  sent_today: 0,
  daily_cap: 30,
  replies_count: 0,
  appointments_booked: 0,
  funnel: [],
  industry_breakdown: []
};

export const INITIAL_CASE_STUDIES = [
  {
    id: 1,
    sector: "clinic",
    title: "Case Study: SmileCraft Implant & Root Canal Centre (Noida Sector 62)",
    locality: "Delhi NCR",
    metric_badge: "62% increase in high-ticket implant inquiries, 4.2x consultation conversion rate.",
    metrics: "62% increase in high-ticket implant inquiries, 4.2x consultation conversion rate.",
    tags: [
      "dental implants",
      "implants",
      "root canal",
      "rct",
      "painless rct",
      "prosthodontics",
      "crowns",
      "bridges",
      "dental"
    ],
    summary: "Implemented an automated Procedure Guide & Dental Implant Cost Estimator Bot on WhatsApp, increasing high-ticket full-mouth rehabilitation and implant inquiries by 62% in 45 days.",
    leads_count: 0
  },
  {
    id: 2,
    sector: "clinic",
    title: "Case Study: Dr. Sharma's Advanced Dental Care (Sector 14, Delhi NCR)",
    locality: "Delhi NCR",
    metric_badge: "38 direct patient bookings in 30 days, zero Practo commissions, 3.8x ROI.",
    metrics: "38 direct patient bookings in 30 days, zero Practo commissions, 3.8x ROI.",
    tags: [
      "invisalign",
      "aligners",
      "invisible aligners",
      "clear aligners",
      "orthodontics",
      "smile makeover",
      "dental clinic"
    ],
    summary: "Implemented an interactive WhatsApp Treatment Cost Estimator and 24/7 Appointment Booking Bot for Dr. Sharma's clinic, generating 38 direct patient bookings for Invisible Aligners in 30 days without paying third-party lead broker commissions.",
    leads_count: 0
  },
  {
    id: 3,
    sector: "clinic",
    title: "Case Study: MediCare Multi-Speciality Clinic (South Delhi)",
    locality: "Delhi NCR",
    metric_badge: "65% front-desk call load reduction, 40% repeat consultation growth, 98% appointment confirmation rate.",
    metrics: "65% front-desk call load reduction, 40% repeat consultation growth, 98% appointment confirmation rate.",
    tags: [
      "clinic",
      "doctor",
      "hospital",
      "appointment booking",
      "patient retention",
      "front desk",
      "healthcare",
      "google reviews"
    ],
    summary: "Deployed a 24/7 WhatsApp Appointment Booking and Patient Retention Bot, reducing front-desk manual workload by 65% and boosting patient repeat consultations by 40%.",
    leads_count: 0
  },
  {
    id: 4,
    sector: "jewellery",
    title: "Case Study: Heritage Jewellers (South Extension, Delhi)",
    locality: "Delhi NCR",
    metric_badge: "3.4x bridal consultation surge, 4,200+ digital lookbook views, 92% customer satisfaction.",
    metrics: "3.4x bridal consultation surge, 4,200+ digital lookbook views, 92% customer satisfaction.",
    tags: [
      "jewellery",
      "gold",
      "diamond",
      "bridal lookbook",
      "solitaire",
      "karat",
      "ornaments",
      "wedding"
    ],
    summary: "Built an Ultra-Luxury Mobile Digital Lookbook & WhatsApp Diamond Certificate Delivery Bot, driving a 3.4x surge in bridal walkthrough appointments and wedding season catalog inquiries.",
    leads_count: 0
  },
  {
    id: 5,
    sector: "realestate",
    title: "Case Study: Apex Realty Consultants (Golf Course Road, Gurugram)",
    locality: "Delhi NCR",
    metric_badge: "120 verified on-site visits booked, 85% response rate within 2 minutes, ₹0 broker split fees.",
    metrics: "120 verified on-site visits booked, 85% response rate within 2 minutes, ₹0 broker split fees.",
    tags: [
      "real estate",
      "realtor",
      "luxury apartments",
      "site visits",
      "floorplans",
      "property",
      "broker",
      "builders"
    ],
    summary: "Implemented an automated WhatsApp Floorplan & Brochure Delivery Bot with 24/7 Site-Visit Scheduling, generating 120 verified buyer site visits in 60 days without paying portal commission splits.",
    leads_count: 0
  },
  {
    id: 6,
    sector: "general",
    title: "Solution Spec: Google 5-Star Review Growth Booster",
    locality: "Delhi NCR",
    metric_badge: "4.8x increase in monthly Google reviews, average 4.9★ rating maintenance.",
    metrics: "4.8x increase in monthly Google reviews, average 4.9★ rating maintenance.",
    tags: [
      "google reviews",
      "5 star rating",
      "local seo",
      "google maps",
      "reputation",
      "patient reviews"
    ],
    summary: "Automated post-service WhatsApp trigger that prompts satisfied clients and patients to leave a 5-star Google review within 2 hours of treatment, propelling businesses to the #1 local Google Maps rank.",
    leads_count: 0
  },
  {
    id: 7,
    sector: "clinic",
    title: "Solution Spec: Interactive Dental Treatment Cost Estimator Bot",
    locality: "Delhi NCR",
    metric_badge: "Doubles patient booking conversions by addressing price transparency upfront.",
    metrics: "Doubles patient booking conversions by addressing price transparency upfront.",
    tags: [
      "treatment cost estimator",
      "invisalign cost",
      "implant price",
      "rct price",
      "pricing bot",
      "transparency",
      "conversion"
    ],
    summary: "An interactive WhatsApp chatbot that allows prospective patients to calculate estimated costs for popular procedures (Invisible Aligners, Dental Implants, Root Canal, Braces) based on complexity and materials.",
    leads_count: 0
  },
  {
    id: 8,
    sector: "fitness",
    title: "IronCore Fitness & Crossfit: 142 Free Trial Passes Delivered with 41% Walk-in Conversion",
    locality: "Delhi NCR",
    metric_badge: "142 automated trial passes generated and 41% walk-in membership conversion rate",
    metrics: "142 automated trial passes generated and 41% walk-in membership conversion rate",
    tags: [
      "gym",
      "fitness",
      "crossfit",
      "free trial pass",
      "membership renewals",
      "whatsapp bot"
    ],
    summary: "Deployed an automated WhatsApp Free 1-Day Trial Pass generator and membership pricing bot for a premier gym in Gurugram, dramatically increasing footfall and membership sales.",
    leads_count: 0
  },
  {
    id: 9,
    sector: "salon_spa",
    title: "Aura Luxe Salon & Spa: 58% Reduction in Front-Desk No-Shows & 84 New Bridal Inquiries",
    locality: "Delhi NCR",
    metric_badge: "58% reduction in front-desk no-shows and 84 bridal package bookings in 30 days",
    metrics: "58% reduction in front-desk no-shows and 84 bridal package bookings in 30 days",
    tags: [
      "salon",
      "spa",
      "appointment booking",
      "bridal packages",
      "no-shows",
      "whatsapp bot"
    ],
    summary: "Implemented a 24/7 WhatsApp Stylist Appointment Booking and Bridal Package Estimator bot for a premium unisex salon in Delhi NCR, reducing missed appointments and scaling high-ticket bridal bookings.",
    leads_count: 0
  }
];
