export type NavItem = { href: string; label: string; icon: string };

// SVG path data for the tab icons.
export const ICONS = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  calendar: "M4 5h16v15H4zM4 9h16M8 3v4M16 3v4",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  check: "M4 12.5l5 5L20 6",
  rules: "M7 3h7l5 5v13H7zM14 3v5h5M10 12h6M10 16h6",
};

export const CUSTOMER_NAV: NavItem[] = [
  { href: "/dashboard", label: "Home", icon: ICONS.home },
  { href: "/bookings", label: "Bookings", icon: ICONS.calendar },
  { href: "/profile", label: "Profile", icon: ICONS.person },
];

export const BUSINESS_NAV: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: ICONS.home },
  { href: "/business/bookings", label: "Bookings", icon: ICONS.calendar },
  { href: "/business/services", label: "Services", icon: ICONS.list },
  { href: "/business/policies", label: "Policies", icon: ICONS.rules },
];

export const ADMIN_NAV: NavItem[] = [{ href: "/admin", label: "Reviews", icon: ICONS.check }];