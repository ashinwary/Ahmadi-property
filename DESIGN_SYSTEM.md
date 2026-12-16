# Design System

Status: built in Phase 4 and approved by the owner with Phase 5, 2026-12-08. The working version is the `/design-system` page. Colours, type sizes and shared styles are defined in `src/app/globals.css`.

## 1. Idea

**From the lake north.** Durham's communities run from the Lake Ontario shoreline up into farmland and small towns. The site uses that geography as its signature: a finely drawn map of the region, with the shoreline at its foot, is how visitors choose where to look.

- It appears large once, on the homepage, and smaller on community pages to show where you are.
- Choosing a place updates the photograph and the link to its homes.
- It is drawn from official open data by `scripts/build-region-map.mjs`, and always has an ordinary list beside it.
- Lines follow the shore, like the water on an engraved map. This is the one decorative element. They belong to Lake Ontario only: they fade out going north, so inland lakes near the top edge do not show as stray ripples, and just past each side of the view, where the map data is cut off (Phase 15).
- The chosen place is ivory, not gold, because a gold Toronto filled the screen.
- On phones the map comes first and its small labels are hidden. The list names every place.
- The licence credit must appear wherever the map does.
- **Eight areas (2026-12-09).** The same drawing covers Durham Region, the City of Toronto, York, Peel, Halton, Niagara, Waterloo Region and Oxford County. Durham keeps the large map on the homepage. The Communities page has a map of all eight areas, and each area page has a small locator (outlines only, no lake, to keep the page light) and a map of its towns. Labels scale with the map's width so they read the same size everywhere. Long names go on two lines. Each map carries only the outlines near its own frame.
- First Nations reserve lands are drawn as land. They are not part of any municipality, and without them the map would show them as lakes.
- Known limit: the data covers Ontario only, so the Niagara River's far bank (New York State) is not drawn, and the water lines run along Niagara's eastern edge as if it faced open water.

Everything else stays quiet: strong photographs, generous space, exact typography.

## 2. Colour

The brief's palette, with measured contrast.

| Token | Value | Use |
|---|---|---|
| `navy` | #101D2C | Headings, main buttons, footer, one dark section per page |
| `charcoal` | #222831 | Body text |
| `ivory` | #FAF9F6 | Page background |
| `gold` | #C5A46D | Fine accents; text and focus ring **on navy only** |
| `grey` | #E9EAEC | Quiet panels, dividers |

Added because the brief's palette has no accessible colour for these jobs:

| Token | Value | Use | Contrast on ivory |
|---|---|---|---|
| `bronze` | #7A5C28 | Links and small accents on light backgrounds | 5.89 |
| `slate` | #56606D | Secondary text | 6.06 |
| `outline` | #7C8590 | Field borders | 3.55 |
| `navy-raised` | #1B2B3D | Map areas and button hover | Background only |
| `mist` | #B9C0C8 | Secondary text on navy | 9.27 on navy |
| `error` | #A3322B | Errors, with an icon and words | 6.54 |
| `success` | #2F6B4F | Confirmation, with an icon and words | 5.98 |

| Pair | Contrast | Verdict |
|---|---|---|
| Navy on ivory | 16.16 | Use |
| Charcoal on ivory | 14.09 | Use |
| Gold on navy | 7.22 | Use |
| **Gold on ivory** | **2.24** | **Never for text, icons or field borders** |
| **White on gold** | **2.36** | **Never** |

Normal text needs 4.5; large text, icons and field borders need 3. Gold should cover only a very small part of any screen. No gradients in gold, no gold buttons.

## 3. Typography

| Role | Typeface | Reason |
|---|---|---|
| Headings | **Ibarra Real Nova** | A book serif with a warm, engraved character that suits the map |
| Text, navigation, forms, prices | **Hanken Grotesk** | Clear at small sizes, quiet beside the serif |

Both are on Google Fonts and served from our own site. Compared in the browser with Newsreader and Instrument Sans using the real headline: this pair has more character and a calmer weight at large sizes. Its word spaces are wide, so headings tighten them slightly. Prices align in columns.

| Step | Phone | Desktop | Line height |
|---|---|---|---|
| Display | 44 px | 88 px | 1.0 |
| Heading 1 | 36 | 60 | 1.08 |
| Heading 2 | 30 | 44 | 1.15 |
| Heading 3 | 24 | 28 | 1.25 |
| Lead | 19 | 22 | 1.5 |
| Body | 17 | 17 | 1.6 |
| Small | 14 | 14 | 1.5 |

- Sizes use `rem`, so browser text settings work.
- Serif from 24 px up only. Text lines stay under about 70 characters.
- Sentence case. No all-capitals labels, and no single word in a headline set in italic or gold.

## 4. Layout

- 12 columns on desktop, 8 on tablet, 4 on phone. Maximum content width 1360 px; photographs may run to the edge.
- Spacing steps: 4, 8, 12, 16, 24, 32, 48, 64, 96, 144.
- Text aligns left. Section layouts vary with their content.
- Corners: 2 px on fields and buttons, square photographs. Shadows only on things that float: menus, dialogs, chat.

```
Homepage opening, desktop
+----------------------------------------------------------+
| Ahmadi Property    Buy Sell Properties ...   [Book]      |
| [Brokerage name, as registered]                          |
+----------------------------------------------------------+
|                                                          |
|        full-width residential photograph                 |
|                                                          |
|  Find Your Place.                                        |
|  Build Your Future.                                      |
|  supporting text     [Explore Properties] [Sell ...]     |
+----------------------------------------------------------+
|  Location  |  Price  |  Type  |  Beds  |  Baths  [Search] |
+----------------------------------------------------------+
```

On phones the search becomes one field that opens the full filters.

## 5. Components

| Component | Rules |
|---|---|
| Header | Brokerage name always visible, never hidden by scrolling unless the brand name is hidden too |
| Buttons | Main: navy with ivory text. On navy: ivory with navy text. Second choice: outlined. One main button per area |
| Property listing | Large photograph, price, address or area, beds, baths, size, status. No box around it. Listing brokerage shown |
| Status | Words first, with a shape. Never colour alone |
| Demonstration label | Solid, on the photograph and beside the title. Cannot be switched off |
| Forms | Visible labels, help before the field, errors beside it and summarized at the top. Typed text is never lost |
| Gallery | Keyboard, swipe, counter, close button, focus returned on closing |
| AI advisor | Navy button with text "Ask Ahmadi AI". Opens only when pressed. The home page's example questions are buttons that open it with the question typed in; nothing is sent until the visitor presses Send. While the AI is switched off, the home page section is hidden on the public site |
| Empty results | Say what limited the search and offer one-press changes |
| Admin | Same type and colours, denser spacing, plain tables and forms |

## 6. Photography

- Real architecture and real places, in natural light. Level verticals, no heavy filters.
- Never show a stock home as if it were a listing, or a photograph of one town as another.
- No pictures suggesting what kind of person belongs in a home or area.
- Record the source and permission for every image.
- Text sits on a photograph only where contrast is measured at every screen size.

## 7. Motion

- One planned moment: the map's water lines spread out from the shore once when first seen, in under a second.
- Otherwise motion only answers an action: opening, filtering, saving. 150 to 250 milliseconds.
- No section fade-ins, parallax, autoplay or moving counters.
- With reduced motion set, changes are instant and the map is already drawn.

## 8. Accessibility

Target WCAG 2.2 AA. Touch targets 44 px where possible and never under 24. A visible 3 px focus ring, navy on light and gold on navy, never hidden behind the header or chat button. Pages work at 320 px wide and 200% text size. Help and contact stay in the same place on each page.

## 9. Words

Plain, specific and calm. A button says what happens and keeps the same name afterwards. Avoid "dream", "luxury" and "exclusive" as filler, except where the owner's brief sets the wording. Every claim needs a source.

## 10. What is built

| Component | File in `src/components` | Still to come |
|---|---|---|
| Buttons | `ui/button.tsx` | |
| Text, select, message and consent fields | `ui/fields.tsx` | Error summary, with the first real form |
| Notices | `ui/notice.tsx` | |
| Brand and brokerage name | `site/identity-mark.tsx` | Logo, after name clearance |
| Region map, and the smaller locator map | `site/region-map.tsx`, `community/locator-map.tsx` | |
| Property card, list row, status, save button, demonstration drawings, gallery | `property/` | Photographs, with real listings |
| Filters, sort menu, results map, saved homes | `search/` | |
| Header, phone menu, footer, contact details | `site/` | |
| Homepage sections, search bar, drawings | `home/` | |
| Contact form | `site/contact-form.tsx` | Sending, Phase 12 |
| Owner note | `ui/owner-note.tsx` | Never appears on the public site |
| Admin, AI advisor | | Phases 10 and 11 |

Demonstration homes use line drawings, not photographs, so they cannot pass for real listings.

## 11. Still to settle

1. Clearance of the brand name, then the logo. The browser icon is a plain shoreline pattern, not a logo
2. A permanent homepage photograph. The current one is temporary and shows winter holiday decorations. A replacement must keep text contrast at 4.5:1 for the paragraph and 3:1 for the headline, measured on the picture. Options, in order of preference (Phase 15):
   1. **The Lake Ontario shore in Durham**, for example the Ajax or Whitby waterfront at dusk, taken by the agent or a hired photographer. It matches the map's idea of working from the lake north, and a place cannot be mistaken for a listing.
   2. **A real Durham home the agent has sold or listed**, photographed with the owner's written permission, without seasonal decorations. The caption names the community, never the address.
   3. **Licensed stock of a named Durham place**, such as Port Perry's or Whitby's main street, under a licence that allows advertising use. It must show the place it claims to show.

   Record the source and permission in `src/config/photos.ts`, and avoid people whose appearance could suggest who belongs in an area (§6).
