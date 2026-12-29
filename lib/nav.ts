// Links for the top bar and the phone tab bar, per role. Plain data, so both
// server pages and browser components can use it.

// wideOnly = only on wide screens; phones and tablets have no more room
export type NavItem = { href: string; label: string; icon: string; wideOnly?: boolean };

// SVG path data for the tab icons.
export const ICONS = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  calendar: "M4 5h16v15H4zM4 9h16M8 3v4M16 3v4",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14a6.5 6.5 0 0 1 3.5 6",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  check: "M4 12.5l5 5L20 6",
  rules: "M7 3h7l5 5v13H7zM14 3v5h5M10 12h6M10 16h6",
  chart: "M4 20h16M7 20v-7M12 20V5M17 20v-10",
  shop: "M4 9l1.5-5h13L20 9M4 9h16M5 9v11h14V9M10 20v-6h4v6",
};

export const CUSTOMER_NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: ICONS.home },
  { href: "/bookings", label: "Bookings", icon: ICONS.calendar },
  { href: "/profile", label: "Profile", icon: ICONS.person },
];

export const BUSINESS_NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: ICONS.home },
  { href: "/business/bookings", label: "Bookings", icon: ICONS.calendar },
  { href: "/business/jobs", label: "Jobs", icon: ICONS.check },
  { href: "/business/staff", label: "Staff", icon: ICONS.people },
  { href: "/business/services", label: "Services", icon: ICONS.list },
  { href: "/business/policies", label: "Policies", icon: ICONS.rules },
  { href: "/business/reports", label: "Reports", icon: ICONS.chart, wideOnly: true },
];

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Reviews", icon: ICONS.check },
  { href: "/admin/customers", label: "Customers", icon: ICONS.people },
  { href: "/admin/businesses", label: "Businesses", icon: ICONS.shop },
  //{ href: "/admin/permits", label: "Permits", icon: ICONS.rules },
];