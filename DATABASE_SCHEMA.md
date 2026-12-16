# Database Schema

Status: built in Phase 9, 2026-12-08. The migrations in `supabase/migrations/` are the source of truth, sections 10 to 15 list where they differ from this plan. Completed to the owner's table design on 2026-12-12. Tested in PGlite (PostgreSQL in the test runner); not yet run on a Supabase project. Set-up steps: `supabase/README.md`.

## 1. Conventions

- Lowercase `snake_case` names. Times are `timestamptz`. Prices are `numeric(12,2)` in Canadian dollars.
- Internal keys are `bigint` identity. Anything shown in a web address uses a slug or a random ID, so records cannot be guessed by counting.
- Status values are text with `check` constraints.
- Every foreign key is indexed.
- Row Level Security (RLS) is on for **every** table. No policy means no access.

## 2. The nine tables in the owner's design

The database already held most of this design, so nothing was built twice. Where a table exists under another name, a **read-only view** carries the requested name. It stores nothing of its own, so personal information is kept once. Visitors cannot read any of the views, and nobody can write through them.

| Requested table | Where it is | Why |
|---|---|---|
| profiles | Table `admin_users`, view `profiles` | Only admins have logins; visitors need no account |
| properties | Table `properties` | |
| property_images | Table `property_images` | |
| leads | Table `leads`, plus three detail tables | Buyers, sellers and renters give different details |
| viewing_requests | Table `appointment_requests`, view `viewing_requests` | One table also holds consultations |
| contact_messages | Table `leads`, view `contact_messages` | A contact message is a lead; a second copy would double the personal information |
| chatbot_conversations | Table `ai_conversations`, view `chatbot_conversations` | |
| chatbot_messages | Table `ai_messages`, view `chatbot_messages` | The view leaves out technical data |
| activity_logs | Table `audit_log`, view `activity_logs` | |

Each requested field and where it is kept:

**profiles**

| Field | Column | Type |
|---|---|---|
| User ID | `user_id` | uuid, unique. The Supabase login. Deliberately no foreign key: see section 4 |
| Full name | `display_name` (view: `full_name`) | text |
| Email | Supabase's login table, shown by the view | Not copied, so it cannot go out of date. The owner sees all; others see their own |
| Role | `role` | `owner` or `staff` |
| Created date | `created_at`, `updated_at` | timestamptz |

**properties**

| Field | Column | Type |
|---|---|---|
| Property ID | `id` | bigint. Web addresses use `slug` |
| Title, description | `title`, `description` | text |
| Property type | `property_type` | detached, semi_detached, townhouse, condo, investment, commercial, vacant_land |
| Listing type | `listing_type` | `sale` or `rent`. **A rental can be prepared but not published**, because every page presents a price as a sale price |
| Price | `list_price` | numeric(12,2), above zero. For a rental, the rent per month |
| Address, postal code | `street_address`, `postal_code` | text. Private unless the admin chooses to show them |
| City, province | `communities.name`, `communities.province` through `community_id` | Kept once per place, so two homes in Oshawa cannot disagree |
| Bedrooms, bathrooms | `bedrooms`, `bedrooms_extra`, `bathrooms` | smallint, smallint, numeric(3,1) |
| Parking, square footage | `parking_spaces`, `square_feet` | smallint, integer |
| Lot size | `lot_size` | text, as supplied ("50 × 110 ft") |
| Features | Table `property_features` | One row per feature |
| Listing status | `status` | active, pending, sold, leased, unavailable. A rental cannot be "sold" |
| Featured | `is_featured` | boolean |
| MLS number | `listing_reference` | Optional, exactly as supplied. The same number cannot be entered twice |
| Created, updated | `created_at`, `updated_at` | timestamptz |

**property_images:** `id`, `property_id`, `storage_path`, `position` (display order), `is_cover` (at most one per property), `alt_text`, `width`, `height`, `created_at`, `updated_at`.

**leads:** `id`, `full_name`, `email`, `phone`, `lead_type` (category), `preferred_location`, `budget_min` and `budget_max` (numeric(12,2)), `timeline`, `source`, `status`, `created_at`, `updated_at`. Property requirements are in `buyer_requirements`, `rental_requirements` or `seller_details`. Consent is in `consent_records`, with the exact wording, time and any withdrawal.

**viewing_requests:** `id`, `property_id`, `lead_id`, `preferred_date` (date), `preferred_time` (time, needs a date), `preferred_times` (the visitor's own words), `additional_message` (the lead's message), `status`, `created_at`, `updated_at`. **The website's form still sends only the visitor's own words**; the date and time columns are ready but empty.

**contact_messages:** `id`, `name`, `email`, `phone`, `message`, `consent` (true while the consent is recorded and not withdrawn), `submitted_at`.

**chatbot_conversations:** `id`, `session_identifier` (a one-way code, not an address or a name), `lead_id` (only when the visitor became a lead), `summary`, `created_at`.

**chatbot_messages:** `id`, `conversation_id`, `sender` (`user` or `assistant`), `content`, `created_at`.

**activity_logs:** `id`, `user_id`, `action` (insert, update, delete), `record_type`, `record_id`, `created_at` (timestamp). The table also keeps which fields changed, never their values. A trigger writes it, so no one can skip it.

## 3. All 25 tables

The first brief's 12 tables plus 13 supporting ones (marked +).

```mermaid
erDiagram
  communities ||--o{ communities : contains
  communities ||--o{ community_facts : has
  communities ||--o{ properties : locates
  properties ||--o{ property_images : has
  properties ||--o{ property_features : has
  properties ||--o{ property_consents : permits
  properties ||--o{ appointment_requests : for
  properties ||--o{ saved_properties : saved
  leads ||--o{ lead_notes : has
  leads ||--o| buyer_requirements : has
  leads ||--o| seller_details : has
  leads ||--o{ appointment_requests : makes
  leads ||--o{ consent_records : gives
  ai_conversations ||--o{ ai_messages : contains
  ai_conversations ||--o{ ai_pending_actions : drafts
  ai_conversations |o--o{ leads : creates
  leads ||--o| rental_requirements : has
  properties |o--o{ leads : "asked about"
  newsletter_subscribers ||--o{ consent_records : gives
  admin_users |o--o{ lead_notes : writes
  admin_users |o--o{ appointment_requests : confirms
  admin_users |o--o{ audit_log : "acts in"
```

### Listings

**properties**

| Column | Type | Notes |
|---|---|---|
| id | bigint | Key |
| slug | text unique | Web address |
| title, description | text | |
| property_type | text | detached, semi_detached, townhouse, condo, investment, commercial, vacant_land |
| is_luxury | boolean | The brief's "luxury homes" category. A flag, because a detached home can also be luxury |
| list_price | numeric(12,2) | Must be above zero. Private column |
| public_price | generated | `list_price` while active or pending, otherwise empty |
| street_address, postal_code | text | Private columns |
| show_exact_address | boolean | Default false |
| public_address, public_postal_code | generated | Filled only when `show_exact_address` is true |
| listing_type | text | `sale` or `rent`. Rentals cannot be published yet |
| community_id | bigint | Link to `communities`, which holds the city and province |
| latitude, longitude | numeric | Private columns |
| public_latitude, public_longitude | generated | Exact, or rounded to two decimals (roughly a kilometre) when the address is hidden |
| bedrooms, bedrooms_extra | smallint | For example "3 + 1" |
| bathrooms | numeric(3,1) | |
| square_feet | integer | Optional |
| lot_size | text | As supplied |
| parking_spaces | smallint | |
| status | text | active, pending, sold, leased, unavailable |
| listing_reference | text | Optional. Never invented |
| listing_brokerage | text | Required before publishing |
| source | text | `manual` for now |
| is_featured, is_published, is_verified, is_demo | boolean | All default false |
| advertise_from, advertise_until | timestamptz | Copied from the owner's advertising consent |
| listed_at, created_at, updated_at | timestamptz | `listed_at` is the brief's "date added" |

**property_images**: property_id, storage_path, alt_text (required), width, height, position, is_cover. One cover per property.

**property_features**: property_id, label, position.

**property_consents** +: property_id, kind (`advertise_property`, `advertise_sold`, `disclose_price`), party (`seller`, `buyer`), effective_at, expires_at, document_reference, withdrawn_at. Admin only.

**saved_properties**: visitor_hash, property_id, created_at. Created only when a visitor saves a home. Unused: saved homes stay in the visitor's browser, and no one is granted access to this table.

### Communities and content

**communities** +: slug, name, province (default `ON`), region (the area's slug), parent_id, introduction, lifestyle, neighbourhoods, services, seo_title, seo_description, is_published, reviewed_at.

The parent link reflects geography: Bowmanville and Courtice sit in Clarington, Brooklin in Whitby, and Scarborough and North York in Toronto. Searching the parent includes its children.

**community_facts** +: community_id, claim, source_url, checked_at. A community page cannot be published with a factual claim that lacks a source.

**pages** +: key (home, buy, sell, about and so on), content (jsonb checked by a schema), seo_title, seo_description.

**testimonials**: client_display_name, quote, consent_reference, consent_expires_at, is_published. Cannot be published without a consent reference.

**site_settings**: key, value, is_public. Agent, brokerage, contact details and disclosures.

### Leads

**leads**

| Column | Type | Notes |
|---|---|---|
| id, public_id | bigint, uuid | |
| lead_type | text | buyer, seller, rental, general |
| full_name, email | text | Email lowercased |
| phone | text | Optional |
| preferred_location, timeline, message | text | |
| budget_min, budget_max | numeric(12,2) | |
| source | text | website_form, ai_assistant, viewing_request, consultation, valuation_request |
| status | text | new, contacted, qualified, appointment_scheduled, converted, closed |
| property_id, ai_conversation_id | bigint | Optional links |
| last_activity_at, created_at | timestamptz | Drives retention |

**buyer_requirements** +: lead_id, property_types, bedrooms_min, bathrooms_min, neighbourhood, preapproval_status (`yes`, `no`, `in_progress`, `not_stated`), other_preferences.

**rental_requirements** +: lead_id, property_types, bedrooms_min, monthly_budget_max, move_in, other_preferences. Added 2026-12-10. The website lists homes for sale only, so rental leads are followed up personally.

On **leads**, added 2026-12-10: preferred_contact (`email`, `phone`, `text`, `whatsapp`, chosen by the visitor on the confirmation form), callback_requested (the visitor asked to speak with the agent; a request, never an appointment), ai_summary (Ahmadi AI's summary of the conversation, kept apart from the visitor's own message).

**seller_details** +: lead_id, property_address, property_type, bedrooms, bathrooms, approximate_size, already_listed (`yes`, `no`, `not_stated`), other_information.

**lead_notes**: lead_id, admin_user_id, body, follow_up_at, created_at.

**appointment_requests**: lead_id, property_id, kind (`viewing`, `consultation`, `valuation_consultation`), preferred_times, preferred_date, preferred_time, status (`requested`, `confirmed`, `declined`, `cancelled`, `completed`), confirmed_at, confirmed_by. New requests are always `requested`. Only an admin, or a future booking service, can confirm.

**consent_records** +: lead_id or subscriber_id, purpose (`contact_request`, `marketing_email`, `ai_chat_notice`), wording_version, wording, given_at, method, withdrawn_at. Rows are not edited, except to add a withdrawal.

**newsletter_subscribers** +: email, status (`pending`, `confirmed`, `unsubscribed`), confirm_token_hash, unsubscribe_token_hash, confirmed_at, unsubscribed_at.

### AI

**ai_conversations**: public_id, visitor_hash, provider, model, prompt_version, notice_accepted_at, qualification_draft (jsonb, filled by `qualify_buyer` and `qualify_seller`), message_count, input_tokens, output_tokens, estimated_cost, expires_at, created_at.

**ai_messages**: conversation_id, sequence, role, display_text, provider_payload (jsonb, returned to the AI provider unchanged on the next turn), tool_names, created_at.

**ai_pending_actions** +: public_id, conversation_id, kind (`save_lead`, `request_viewing`), payload, status (`awaiting_visitor`, `confirmed`, `cancelled`, `expired`), expires_at. This is how the AI drafts but the visitor decides.

### Operations

**admin_users**: user_id (Supabase login), display_name, role (`owner`, `staff`), is_active.

**notification_outbox** +: kind, reference_id, status, attempts, next_attempt_at, last_error. No personal details: they are read from the lead when sending.

**audit_log** +: admin_user_id, action, table_name, record_id, changed_fields, created_at. Field names only, not personal values.

**rate_limits** +: bucket_key (hashed), window_start, count.

## 4. Relationships

Every foreign key, as the database reports it. All are indexed.

| Table | Column | Belongs to | When that record is deleted |
|---|---|---|---|
| appointment_requests | confirmed_by | admin_users | Kept, link emptied |
| audit_log | admin_user_id | admin_users | Kept, link emptied |
| lead_notes | admin_user_id | admin_users | Kept, link emptied |
| ai_messages | conversation_id | ai_conversations | Deleted too |
| ai_pending_actions | conversation_id | ai_conversations | Deleted too |
| leads | ai_conversation_id | ai_conversations | Kept, link emptied |
| communities | parent_id | communities | Deletion refused |
| community_facts | community_id | communities | Deleted too |
| properties | community_id | communities | Deletion refused |
| appointment_requests | lead_id | leads | Deleted too |
| buyer_requirements | lead_id | leads | Deleted too |
| consent_records | lead_id | leads | Deleted too |
| lead_notes | lead_id | leads | Deleted too |
| rental_requirements | lead_id | leads | Deleted too |
| seller_details | lead_id | leads | Deleted too |
| consent_records | subscriber_id | newsletter_subscribers | Deleted too |
| appointment_requests | property_id | properties | Kept, link emptied |
| leads | property_id | properties | Kept, link emptied |
| property_consents | property_id | properties | Deleted too |
| property_features | property_id | properties | Deleted too |
| property_images | property_id | properties | Deleted too |
| saved_properties | property_id | properties | Deleted too |

Links without a foreign key, on purpose:

- `admin_users.user_id` is the Supabase login's ID. Removing a login must not silently remove the admin record that the activity log points to, so access is ended with `is_active`.
- `audit_log.record_id` and `notification_outbox.reference_id` point to records in several tables, and the log must outlive a deleted record.
- `pages`, `site_settings`, `testimonials` and `rate_limits` stand alone.

## 5. Who can see a listing

A listing is public only when all of these are true:

1. `is_published` and `is_verified`
2. the current time is within `advertise_from` and `advertise_until`
3. status is not `unavailable`

| Status | Shown publicly | Price | Described as available |
|---|---|---|---|
| Active | Yes | Yes | **Yes** |
| Pending | Only with the required consent | List price | No |
| Sold, Leased | Only with the required consent | Never in the first release | No |
| Unavailable | No | No | No |

Default searches return active listings only. The AI tool can return **only** active listings.

Changing a listing to pending, sold or leased clears its advertising dates. It disappears from the public site until an admin records a suitable consent. For sold homes RECO requires the seller's consent before completion and the buyer's consent after completion, or both when price or terms are shown. The dashboard will prompt for the right one.

## 6. Access rules

| Data | Visitor (direct) | Staff | Owner |
|---|---|---|---|
| Public listings, images, features | Read, public columns only | Read, create, edit | Full |
| Published communities, facts, pages, testimonials, public settings | Read | Read, edit | Full |
| Property consents | None | Read, create, withdraw | Full |
| Leads, requirements, notes, appointments | None | Read, edit | Full, export, delete |
| Consent records, subscribers | None | Read | Read, process withdrawals |
| AI conversations | None | Read if linked to a lead | Read, delete |
| Agent, brokerage and legal settings | Read public ones | Read | Edit |
| Admin users, audit log | None | None | Read; manage users |
| Pending actions, notifications, rate limits | None | None | None (server only) |

Visitors never write to the database directly. Their forms go through validated server code.

### Policy patterns to test in Phase 9

```sql
-- Role check in a schema that is not exposed through the API
create function private.has_role(allowed text[]) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid()) and is_active and role = any(allowed)
  );
$$;
revoke execute on function private.has_role(text[]) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.has_role(text[]) to authenticated;

-- Visitors
create policy public_listings on public.properties for select to anon
using (
  is_published and is_verified and status <> 'unavailable'
  and now() >= advertise_from and now() < advertise_until
);

-- Admins: both clauses are required on updates
create policy staff_update on public.properties for update to authenticated
using ((select private.has_role(array['owner','staff'])))
with check ((select private.has_role(array['owner','staff'])));
```

- Policies control rows. **Column grants** keep `list_price`, `street_address`, `postal_code`, `latitude` and `longitude` from visitors.
- A missing advertising date makes the visitor policy fail, so the listing stays hidden.
- Being logged in is not enough. Every admin policy checks `admin_users`. Public sign-up is disabled.
- Multi-factor login is required for admins and is also checked in policies on personal data.

## 7. Indexes

| Index | Serves |
|---|---|
| properties (status, public_price) where published and verified | Default search and price sort |
| properties (community_id, status) | Community pages |
| properties (listed_at desc, id) | Newest first, paging |
| properties (lower(trim(listing_reference))), unique, not for demonstrations | One MLS number, one listing |
| leads (status, created_at desc); leads (email) | Dashboard, privacy requests |
| ai_conversations (expires_at) | Retention job |
| notification_outbox (next_attempt_at) where pending | Retry job |

**Property search, measured 2026-12-12.** On 5,000 invented homes (1,500 of them active and public) in the test database: a filtered search took about 5 ms, one property type 37 ms, one town 32 ms, newest first 220 ms and a keyword 450 ms. Three more indexes were tried (by type, by date, featured only). General search times did not change, so they were not added: an unused index only slows saving. The slow part is preparing the searchable text of every match. This site will hold far fewer homes; if it ever passes about 1,000, store that text in its own column with a text index. These are test-database times, not Supabase times.

## 8. Storage

| Bucket | Access | Rules |
|---|---|---|
| `property-drafts` | Private | JPEG, PNG or WebP, size limit, real file type checked. Location and camera data removed on processing |
| `property-images` | Private (Phase 10) | Processed copies only, with random names. Visitors can read a file only while its listing is public; admins use one-hour signed links |
| `site-images` | Public read | Admin uploads for pages |

Phase 10 made `property-images` private for this reason: a hidden listing's photographs stop loading at once, without moving files.

## 9. Integrity rules

- A property cannot be published without a cover image, listing brokerage, advertising dates and a recorded consent, not withdrawn, that covers all of those dates. For sale: the seller's `advertise_property`. Pending: the seller's `advertise_property` or `advertise_sold`. Sold or leased: an `advertise_sold`; the admin chooses the right party, because the database does not know the completion date. Withdrawing, changing or deleting the consent unpublishes the listing unless another covers it (2026-12-12).
- An admin who has signed in with a password only can read and change nothing except their own admin record. Every staff and owner rule, including photograph storage, needs the second login step (2026-12-12).
- `is_demo` records exist only in the development seed file and are labelled wherever they appear. Production has a constraint that rejects them.
- Saving a lead, its consent and its notification succeeds or fails as one unit.
- Deleting a lead also deletes its notes, requirements, appointments and linked conversation. The log keeps only that a deletion happened.

## 10. As built in Phase 9

- **Public reads go through four functions:** `search_properties`, `featured_properties`, `properties_by_slugs` and `property_details`. They read the view `private.public_listings`, which repeats the visibility rule, so an admin's session cannot show a hidden home on the public site. Their answers are tested to match the demonstration data exactly.
- **Keyword search** matches every word in the title, description, features and place, ignoring case and accents. The catalogue is small, so no full-text index yet. Add one if searches slow down.
- **`demo_drawing`** column added: the line drawing for a demonstration home. Allowed only on demonstration rows.
- **Public address and position** are generated columns: `public_street_address`, `public_postal_code`, `public_latitude`, `public_longitude`.
- **Demonstration rows** are refused unless `private.config.allow_demo` is on. Only the development seed turns it on.
- **`saved_properties`** exists but is unused: saved homes stay in the visitor's browser. It has no grants or policies.
- **Community page text** stays in the code until the dashboard can edit it (Phase 10). The table holds every town in the eight areas (57 rows) and their parents. `region` is the area's slug, such as `durham-region` (migration `20261213120000_areas.sql`, generated from `src/data/places.json`). `search_properties` accepts an area slug as its location (`20261213120100_area_search.sql`).
- **Row security is enabled, not forced,** so the database's own safety functions keep working. Every visitor and admin is subject to it.
- **Saving a lead in one transaction** is built with lead capture in Phase 12.

## 11. As built in Phase 10

- **Dashboard functions:** about 30 `admin_*` functions in `20261209120000_admin.sql`, one per dashboard action. They run as the calling admin (security invoker), so row security applies; visitors cannot call them. Errors use plain messages the dashboard shows as they are.
- **Owner-only actions:** deleting listings, leads and testimonials, and managing admins. A trigger keeps at least one active owner.
- **Photographs:** each has a full copy and a `-card.webp` copy. The first becomes the cover; deleting the cover promotes the next. A published real listing cannot lose its last photograph.
- **Sold, pending or leased** hides a listing and sets `permission_ended`, even when the advertising dates are missing.
- **Testimonials** reach the site only through `published_testimonials()`: published, with consent recorded, and not past the consent's end.
- **Listing cards and details** include photographs only when a listing has them.

## 12. As built in Phase 11

Migration `20261210120000_advisor.sql`.

- **Columns added:** `ai_conversations.turn_started_at` (one reply at a time) and `ai_messages.listing_slugs` (cards shown with a reply).
- **Table added:** `private.ai_spend`, estimated AI spending per Toronto day.
- **Functions**, callable only with the secret key (not by visitors, staff or the owner): `advisor_start`, `advisor_view`, `advisor_open_turn`, `advisor_finish_turn`, `advisor_save_draft`, `advisor_propose`, `advisor_cancel`, `advisor_confirm`, `advisor_delete`, `advisor_purge`.
- **Limits checked in `advisor_open_turn`:** 40 messages per conversation, 10 a minute and 100 a day per visitor, the daily budget, and no second reply while one is running (90 seconds). `advisor_start` allows 5 new conversations an hour per visitor.
- **Drafts** (`ai_pending_actions`) last 30 minutes, are used once, belong to one conversation, and a newer draft of the same kind cancels the older one. `advisor_confirm` saves everything in one transaction and keeps the conversation for 12 months with the lead.

## 13. As built in Phase 12

Migration `20261211120000_leads.sql`.

- **Column added:** `newsletter_subscribers.confirm_sent_at`. A confirmation link works for 7 days.
- **Functions**, callable only with the secret key: `lead_submit`, `newsletter_subscribe`, `newsletter_confirm`, `newsletter_unsubscribe`, `notifications_claim`, `notification_result`.
- **Saving a lead in one transaction** is now built: the lead, an appointment request for viewings, its consent record and a queued alert, or nothing.
- **Limits:** 5 contact messages an hour and 20 a day per visitor; 5 newsletter sign-ups an hour per visitor; at most 3 confirmation emails a day to one address. A viewing request needs a home that is public and active.
- **Newsletter:** only hashes of the link codes are stored. A confirmed address gets no further confirmation emails, and the visitor gets the same answer either way. Unsubscribing withdraws the marketing consent record and keeps the address as `unsubscribed`, the do-not-contact record.
- **Alert queue:** a claimed alert is held for 10 minutes so two senders never send it twice; the email also carries an idempotency key.

## 14. As built in Phase 13

Migration `20261212120000_consultation_retention.sql`.

- **`lead_submit`** also takes consultation requests (`topic` "consultation", `about` buying, selling, renting or unsure). Selling becomes a `valuation_request` lead with a `valuation_consultation` appointment request; the rest are `consultation`. All start as `requested`.
- **`notifications_claim`** also returns the appointment kind, for the alert's subject.
- **`retention_purge()`** applies the proposed periods: conversations and counters (through `advisor_purge`), leads 24 months after last activity (with their consent records and appointment requests), unconfirmed newsletter sign-ups after 30 days, handled alerts after 30 days, audit entries after 24 months. Confirmed and unsubscribed newsletter addresses are kept.
- **`auth_attempt()`**: 10 sign-in attempts per visitor in 15 minutes and 20 per login in an hour; the same for authenticator codes; password-reset requests 5 per visitor and 3 per login an hour.
- All callable only with the secret key.

## 15. The owner's table design (2026-12-12)

Migration `20261216120000_schema_additions.sql`. It only adds; nothing is removed, renamed or rewritten.

- **Columns added:** `properties.listing_type`, `communities.province`, `appointment_requests.preferred_date` and `preferred_time`, `property_images.created_at`, and `updated_at` on `admin_users`, `leads`, `appointment_requests` and `property_images`.
- **Rules added:** rentals cannot be published (`rentals_not_shown_yet`) or marked sold; one MLS number, one listing; a viewing time needs a date.
- **Views added:** `profiles`, `viewing_requests`, `contact_messages`, `chatbot_conversations`, `chatbot_messages`, `activity_logs`. They use the reader's own access rules (`security_invoker`).
- **Not connected yet:** the dashboard has no sale/rent choice, and the viewing form has no date or time fields. Both change screens, so they wait for the owner.
- **Tests:** `tests/database/schema-design.test.ts`. One checks that no migration drops a table or column or empties a table.
