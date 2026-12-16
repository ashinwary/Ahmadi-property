# Frontend to Backend Mapping

Audited 2026-12-12. **Status** describes the code. Everything marked "Built" still needs the real services in `BACKEND_IMPLEMENTATION_PLAN.md` §3 before it works for visitors.

## 1. Public website

| Where | Element | Server code | Database | Status |
|---|---|---|---|---|
| Home, Buy | Property search | Opens `/properties` with filters | `search_properties` | Built |
| Home | Featured homes | `getFeaturedProperties` | `featured_properties` | Built |
| Home | Testimonials | `publishedTestimonials` | `published_testimonials` | Built |
| Home | Newsletter form | `joinNewsletter` | `newsletter_subscribe` | Built; needs email |
| Properties | Filters: keyword, location, price, type, bedrooms, bathrooms, status | `readParams`, `searchProperties` | `search_properties` | Built |
| Properties | Sorting, pages, grid, list and map views | Same | Same | Built |
| Properties | "Remove this filter" suggestions | `findWaysOut` | `search_properties` | Built |
| Property page | Details, gallery, similar homes | `getPropertyDetails`, `getSimilarProperties` | `property_details`, `search_properties` | Built |
| Property page | Photos | `/listing-photos/[...path]` | Bucket `property-images` | Built |
| Property page | Request a viewing, Ask a question | Opens `/contact`, then `sendContact` | `lead_submit` | Built |
| Property page, Saved | Save button, saved list | Browser storage; `/api/saved-homes` | `properties_by_slugs` | Built. Needs no account |
| Property page, Contact | WhatsApp | Link only | None | Working today |
| Contact | Contact form | `sendContact` | `lead_submit` | Built |
| Consultation | Consultation and valuation form | `sendConsultation` | `lead_submit` | Built |
| Newsletter pages | Confirm and unsubscribe buttons | `confirmNewsletter`, `leaveNewsletter` | `newsletter_confirm`, `newsletter_unsubscribe` | Built; needs email |
| Every page | Ahmadi AI chat | `/api/advisor…` | `advisor_*` | Built; hidden until configured |
| Communities | Maps, guides, sources | Files in `src/data` | None | Static by design |
| Community page | "See homes in…" and property search | Opens `/properties` filtered to the place | `search_properties` | Built |
| Buy, Sell | Buttons | Links to search, contact and consultation | None | Working today |
| About, policies | Text | None | None | Static by design |
| Header, footer, menu | Navigation | None | None | Working today |

## 2. Dashboard

| Page | Element | Server code | Database | Status |
|---|---|---|---|---|
| Sign in, verify, security | Password, authenticator set-up and code | `signIn`, `startAuthenticatorSetup`, `finishAuthenticatorSetup`, `verifyAuthenticator` | Supabase Auth, `auth_attempt`, `admin_me` | Built |
| Forgot and set password | Reset link, new password | `requestPasswordReset`, `setPassword` | Supabase Auth | Built; needs email templates |
| Overview | Counts | `requireAdmin` | `admin_overview` | Built |
| Listings | Filter, add, edit, delete | `saveListing`, `deleteListing` | `admin_properties`, `admin_property`, `admin_save_property`, `admin_delete_property` | Built |
| Listing | Photos: upload, describe, cover, order, remove | `uploadPhoto`, `describePhoto`, `changePhoto` | `admin_*_image`, `admin_set_cover`, bucket | Built. Large photos are made smaller in the browser first |
| Listing | Seller consents: record, withdraw | `addConsent`, `withdrawConsent` | `admin_add_consent`, `admin_withdraw_consent` | Built. Publishing requires one that covers the dates |
| Leads | Filter, view | `requireAdmin` | `admin_leads`, `admin_lead` | Built |
| Lead | Status, notes, follow-up, delete | `setLeadStatus`, `addNote`, `deleteLead` | `admin_set_lead_status`, `admin_add_note`, `admin_delete_lead` | Built |
| Appointments | Change status | `setAppointmentStatus` | `admin_appointments`, `admin_set_appointment_status` | Built. The visitor is not emailed |
| Testimonials | Add, edit, delete | `saveTestimonial`, `deleteTestimonial` | `admin_*_testimonial` | Built |
| Admins | Invite, role, access | `inviteAdmin`, `updateAdmin` | Supabase Auth, `admin_add_admin`, `admin_update_admin` | Built |
| Activity | Change history | `requireAdmin` | `admin_activity` | Built |

## 3. Background work

| Trigger | Server code | Database | Status |
|---|---|---|---|
| A lead is saved | `deliverAlerts` emails the agent | `notifications_claim`, `notification_result` | Built; needs email |
| Daily, 13:00 UTC | `/api/cron/notifications` | Same | Built |
| Daily, 08:30 UTC | `/api/cron/retention` | `retention_purge` | Built |

## 4. What happens without each service

| Missing | Result |
|---|---|
| Supabase or `HASH_SECRET` | Demonstration homes before launch, none on the public site. Forms say they are not connected. No dashboard |
| Resend | Leads are still saved and alerts wait. Newsletter sign-up says it is unavailable |
| Anthropic | The chat button does not appear. Everything else works |

## 5. Frontend changes needed

None to the design. The only interface changes were inside the dashboard, on 2026-12-12: photos are made smaller before upload, publishing without consent is explained, and a consent can be withdrawn.
