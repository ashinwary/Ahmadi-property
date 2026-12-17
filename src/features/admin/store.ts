import type { Rpc } from "@/features/properties/database-repository";
import type { contactMethods } from "@/features/ai/confirmation";

/**
 * Every dashboard read and change, as calls to the database's admin functions (supabase/migrations/*_admin.sql).
 * The functions run with the signed-in admin's own rights, so the database decides what each admin may do.
 */

export type Role = "owner" | "staff";
export type Admin = { id: number; displayName: string; role: Role };

export const listingStatuses = { active: "Active", pending: "Pending", sold: "Sold", leased: "Leased", unavailable: "Unavailable" } as const;
export type ListingStatus = keyof typeof listingStatuses;
export const propertyTypes = {
  detached: "Detached", semi_detached: "Semi-detached", townhouse: "Townhouse", condo: "Condo",
  investment: "Investment", commercial: "Commercial", vacant_land: "Vacant land",
} as const;
export type PropertyType = keyof typeof propertyTypes;

export const leadStatuses = {
  new: "New", contacted: "Contacted", qualified: "Qualified",
  appointment_scheduled: "Appointment scheduled", converted: "Converted", closed: "Closed",
} as const;
export type LeadStatus = keyof typeof leadStatuses;
export const leadTypes = { buyer: "Buyer", seller: "Seller", rental: "Rental", general: "General" } as const;
export const leadSources = {
  website_form: "Website form", ai_assistant: "Ahmadi AI", viewing_request: "Viewing request",
  consultation: "Consultation", valuation_request: "Valuation request",
} as const;

export const appointmentStatuses = {
  requested: "Requested", confirmed: "Confirmed", declined: "Declined", cancelled: "Cancelled", completed: "Completed",
} as const;
export type AppointmentStatus = keyof typeof appointmentStatuses;
export const appointmentKinds = { viewing: "Viewing", consultation: "Consultation", valuation_consultation: "Valuation consultation" } as const;

export const consentKinds = {
  advertise_property: "Advertise the property", advertise_sold: "Advertise as sold", disclose_price: "Show the sold price",
} as const;

export type Overview = {
  newLeads: number; followUpsDue: number; requestedAppointments: number;
  publicListings: number; endingSoon: number; unpublished: number;
};

export type ListingRow = {
  id: number; slug: string; title: string; status: ListingStatus; type: PropertyType; community: string;
  listPrice: number; isPublished: boolean; isVerified: boolean; isDemo: boolean; isFeatured: boolean; isPublic: boolean;
  advertiseUntil: string | null; updatedAt: string; cover: string | null; endingSoon: boolean;
};

export type ListingImage = { id: number; path: string; alt: string; width: number; height: number; isCover: boolean };
export type ListingConsent = {
  id: number; kind: keyof typeof consentKinds; party: "seller" | "buyer"; effectiveAt: string; expiresAt: string | null;
  documentReference: string; withdrawnAt: string | null;
};

export type ListingFields = {
  slug: string; title: string; description: string; type: PropertyType; isLuxury: boolean; listPrice: number;
  streetAddress: string | null; postalCode: string | null; showExactAddress: boolean; communityId: number;
  latitude: number | null; longitude: number | null; bedrooms: number | null; bedroomsExtra: number | null;
  bathrooms: number | null; squareFeet: number | null; lotSize: string | null; parkingSpaces: number | null;
  status: ListingStatus; listingReference: string | null; listingBrokerage: string | null;
  isFeatured: boolean; isPublished: boolean; isVerified: boolean;
  advertiseFrom: string | null; advertiseUntil: string | null; features: string[];
};

export type Listing = ListingFields & {
  id: number; isDemo: boolean; isPublic: boolean; listedAt: string; updatedAt: string;
  images: ListingImage[]; consents: ListingConsent[];
};

export type LeadRow = {
  id: number; type: keyof typeof leadTypes; fullName: string; email: string; phone: string | null;
  source: keyof typeof leadSources; status: LeadStatus; createdAt: string; lastActivityAt: string;
  property: string | null; nextFollowUp: string | null; isDue: boolean;
  callbackRequested: boolean; preferredContact: keyof typeof contactMethods | null;
};

export type Lead = Omit<LeadRow, "property" | "nextFollowUp" | "isDue"> & {
  preferredLocation: string | null; timeline: string | null; message: string | null;
  budgetMin: number | null; budgetMax: number | null;
  property: { id: number; title: string; slug: string } | null;
  buyer: { propertyTypes: string[]; bedroomsMin: number | null; bathroomsMin: number | null; neighbourhood: string | null;
    preapproval: string; otherPreferences: string | null } | null;
  seller: { propertyAddress: string | null; propertyType: string | null; bedrooms: number | null; bathrooms: number | null;
    approximateSize: string | null; alreadyListed: string; otherInformation: string | null } | null;
  rental: { propertyTypes: string[]; bedroomsMin: number | null; monthlyBudgetMax: number | null; moveIn: string | null;
    otherPreferences: string | null } | null;
  aiSummary: string | null;
  notes: { id: number; body: string; followUpAt: string | null; createdAt: string; author: string | null }[];
  appointments: { id: number; kind: keyof typeof appointmentKinds; preferredTimes: string | null; status: AppointmentStatus; createdAt: string }[];
  consents: { purpose: string; wording: string; wordingVersion: string; givenAt: string; method: string; withdrawnAt: string | null }[];
  conversation: { role: "user" | "assistant"; text: string; createdAt: string }[] | null;
};

export type AppointmentRow = {
  id: number; kind: keyof typeof appointmentKinds; preferredTimes: string | null; status: AppointmentStatus;
  createdAt: string; leadId: number; fullName: string; property: string | null;
};

export type TestimonialFields = {
  clientDisplayName: string; quote: string; consentReference: string | null; consentExpiresAt: string | null; isPublished: boolean;
};
export type Testimonial = TestimonialFields & { id: number; updatedAt: string };

export type AdminRow = { id: number; userId: string; displayName: string; role: Role; isActive: boolean; createdAt: string };
export type ActivityRow = { id: number; admin: string | null; action: string; table: string; record: string | null; fields: string[]; at: string };

export function adminStore(rpc: Rpc) {
  const call = async <T>(name: string, args: Record<string, unknown> = {}) => (await rpc(name, args)) as T;
  return {
    me: () => call<Admin | null>("admin_me"),
    overview: () => call<Overview>("admin_overview"),

    communities: () => call<{ id: number; name: string }[]>("admin_communities"),
    listings: (criteria: { status?: string; q?: string } = {}) => call<ListingRow[]>("admin_properties", { criteria }),
    listing: (id: number) => call<Listing | null>("admin_property", { property_id: id }),
    saveListing: (id: number | null, fields: ListingFields) => call<number>("admin_save_property", { property_id: id, fields }),
    deleteListing: (id: number) => call<string[]>("admin_delete_property", { property_id: id }),
    addConsent: (id: number, fields: Omit<ListingConsent, "id" | "withdrawnAt">) => call<number>("admin_add_consent", { property_id: id, fields }),

    withdrawConsent: (consentId: number) => call<boolean>("admin_withdraw_consent", { consent_id: consentId }),

    addImage: (id: number, image: { path: string; alt: string; width: number; height: number }) =>
      call<number>("admin_add_image", { property_id: id, storage_path: image.path, alt_text: image.alt, width: image.width, height: image.height }),
    updateImage: (imageId: number, alt: string) => call<null>("admin_update_image", { image_id: imageId, alt_text: alt }),
    setCover: (imageId: number) => call<null>("admin_set_cover", { image_id: imageId }),
    moveImage: (imageId: number, direction: -1 | 1) => call<null>("admin_move_image", { image_id: imageId, direction }),
    deleteImage: (imageId: number) => call<string>("admin_delete_image", { image_id: imageId }),

    leads: (criteria: { status?: string; type?: string; q?: string; due?: string } = {}) => call<LeadRow[]>("admin_leads", { criteria }),
    lead: (id: number) => call<Lead | null>("admin_lead", { lead_id: id }),
    setLeadStatus: (id: number, status: LeadStatus) => call<null>("admin_set_lead_status", { lead_id: id, status }),
    addNote: (id: number, body: string, followUpAt: string | null) => call<number>("admin_add_note", { lead_id: id, body, follow_up_at: followUpAt }),
    deleteLead: (id: number) => call<null>("admin_delete_lead", { lead_id: id }),

    appointments: (criteria: { status?: string } = {}) => call<AppointmentRow[]>("admin_appointments", { criteria }),
    setAppointmentStatus: (id: number, status: AppointmentStatus) =>
      call<null>("admin_set_appointment_status", { appointment_id: id, status }),

    testimonials: () => call<Testimonial[]>("admin_testimonials"),
    saveTestimonial: (id: number | null, fields: TestimonialFields) => call<number>("admin_save_testimonial", { testimonial_id: id, fields }),
    deleteTestimonial: (id: number) => call<null>("admin_delete_testimonial", { testimonial_id: id }),

    admins: () => call<AdminRow[]>("admin_admins"),
    addAdmin: (userId: string, displayName: string, role: Role) =>
      call<number>("admin_add_admin", { user_id: userId, display_name: displayName, role }),
    updateAdmin: (id: number, change: { role: Role; isActive: boolean }) =>
      call<string>("admin_update_admin", { admin_id: id, role: change.role, is_active: change.isActive }),
    activity: (offset = 0) => call<ActivityRow[]>("admin_activity", { result_offset: offset }),
  };
}

export type AdminStore = ReturnType<typeof adminStore>;
