export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "https://api.kingcreativestudio.my.id/glowbabyspa/api";

export const UPLOAD_BASE_URL =
  import.meta.env.VITE_UPLOAD_URL || "https://api.kingcreativestudio.my.id/glowbabyspa/uploads";

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: "/auth/login",
    PROFILE: "/auth/profile",
  },
  DASHBOARD: "/dashboard",
  CUSTOMERS: {
    LIST: "/customers",
    DETAIL: (id) => `/customers/${id}`,
    ACTIVE_MEMBERSHIP: (id) => `/customers/${id}/active-membership`,
  },
  SERVICES: {
    LIST: "/services",
    DETAIL: (id) => `/services/${id}`,
  },
  THERAPISTS: {
    LIST: "/therapists",
    DETAIL: (id) => `/therapists/${id}`,
  },
  THERAPIST_ATTENDANCE: {
    LIST: "/therapist-attendance",
    DETAIL: (id) => `/therapist-attendance/${id}`,
  },
  BOOKINGS: {
    LIST: "/bookings",
    DETAIL: (id) => `/bookings/${id}`,
    STATUS: (id) => `/bookings/${id}/status`,
  },
  DISCOUNTS: {
    LIST: "/discounts",
    DETAIL: (id) => `/discounts/${id}`,
  },
  MEMBERSHIP_PACKAGES: {
    LIST: "/membership-packages",
    DETAIL: (id) => `/membership-packages/${id}`,
  },
  CUSTOMER_MEMBERSHIPS: {
    LIST: "/customer-memberships",
    DETAIL: (id) => `/customer-memberships/${id}`,
    BENEFITS: (id) => `/customer-memberships/${id}/benefits`,
  },
  INVENTORY: {
    LIST: "/inventory",
    MOVEMENTS: "/inventory/movements",
    ADJUST: "/inventory/adjust",
  },
  TRANSACTIONS: {
    LIST: "/transactions",
    DETAIL: (id) => `/transactions/${id}`,
  },
  REPORTS: {
    SALES: "/reports/sales",
    BOOKINGS: "/reports/bookings",
    MEMBERSHIPS: "/reports/memberships",
  },
  WHATSAPP: {
    TEMPLATES: "/whatsapp/templates",
    TEMPLATE: (id) => `/whatsapp/templates/${id}`,
    RECEIPT: (id) => `/whatsapp/generate/receipt/${id}`,
    MEMBERSHIP_EXPIRY: (id) => `/whatsapp/generate/membership-expiry/${id}`,
    BOOKING_REMINDER: (id) => `/whatsapp/generate/booking-reminder/${id}`,
    BOOKING_REMINDERS: "/whatsapp/booking-reminders",
  },
};
