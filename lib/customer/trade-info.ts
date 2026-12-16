// What each trade looks like on the customer pages. The points describe how
// a job runs on eServiceMo (from the project documentation's workflow
// steps), not promises about any one business.
//
// image: a photo in public/trades/ of someone doing this kind of work.
// Use your own photos (with the people's permission) or free-licence stock
// photos. If a file is missing, the banner falls back to a plain colour.
export type TradeInfo = { headline: string; points: string[]; image: string; imageAlt: string };

export const ALL_TRADES_INFO: TradeInfo = {
  headline: "Five kinds of local service, booked and tracked in one place.",
  points: [
    "Every business here is checked by the administrator first.",
    "See each job's progress from quotation to completion.",
    "Know your down payment and remaining balance at a glance.",
  ],
  image: "/trades/all.jpg",
  imageAlt: "A service worker at a customer's home",
};

export const TRADE_INFO: Record<string, TradeInfo> = {
  "glass-aluminum": {
    headline: "Windows, doors and partitions, measured and installed.",
    points: [
      "A site visit and measurement come before the quotation.",
      "A lead installer and helper are scheduled for your job.",
      "Pay a down payment to start, and the balance when it is done.",
    ],
    image: "/trades/glass-aluminum.jpg",
    imageAlt: "A worker installing an aluminum window frame",
  },
  "computer-cctv": {
    headline: "Computer repair and CCTV set-up, from check-up to done.",
    points: [
      "A diagnostic check-up or site survey comes first.",
      "Follow each step of the repair or installation here.",
      "Upload your payment receipt; staff confirm it for you.",
    ],
    image: "/trades/computer-cctv.jpg",
    imageAlt: "A technician repairing a computer",
  },
  catering: {
    headline: "Food for your event, planned and on time.",
    points: [
      "Choose a package and tell them your event date and guests.",
      "Reserve the date with a down payment.",
      "See what is left to pay before the event.",
    ],
    image: "/trades/catering.jpg",
    imageAlt: "Caterers setting out food for an event",
  },
  "air-conditioning": {
    headline: "Cleaning, check-ups and repairs for your aircon.",
    points: [
      "Book a visit at a time that fits your day.",
      "A technician and helper come to your home.",
      "Track the job and your balance in one place.",
    ],
    image: "/trades/air-conditioning.jpg",
    imageAlt: "A technician cleaning an air-conditioning unit",
  },
  "beauty-wellness": {
    headline: "Hair, nails and wellness, by appointment.",
    points: [
      "Pick a slot instead of waiting in line.",
      "Get a confirmation of your appointment.",
      "Pay in the shop or upload an e-wallet receipt.",
    ],
    image: "/trades/beauty-wellness.jpg",
    imageAlt: "A stylist doing a customer's hair",
  },
};