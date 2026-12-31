# Brand guidelines

**ADAYVO. Make Every Day Count.** Small steps. Consistent progress. Everyday evolution.

Personality: confident, warm, grounded, modern, human, motivating. Never guilt-driven.

## Colour

| Role | Colour | Notes |
|---|---|---|
| Primary | Forest `#244D3B` | Brand surfaces, primary buttons (light theme) |
| Background | Ivory `#F4F0E7` | Light theme page |
| Text | Charcoal `#252923` | Light theme text |
| Secondary | Olive `#858B67` | Decorative only; too light for body text |
| Neutral | Stone `#D8D3C7` | Borders and dividers |
| Accent | Terracotta `#C87954` | Sparing emphasis |
| Highlight | Amber `#D6A45D` | The sun in the mark, progress highlights |

The app uses semantic tokens (`bg`, `surface`, `ink`, `muted`, `line`, `primary`, ...) defined in `apps/web/src/styles.css`. Dark mode is its own palette (deep green-charcoal `#141813`, ivory text, mint primary `#8DBB9E`), not an inversion. Muted text and the primary colour were chosen for at least 4.5:1 contrast on their backgrounds in both themes (checked by calculation; a full audit with real tooling is still to do).

## Type

Manrope, self-hosted (variable font). Headings 700-800 with slightly tight tracking; body 400-600. The wordmark is Manrope ExtraBold, all caps, wide tracking, converted to outlines in the logo files.

## Logo

An abstract **A**. The left leg is straight; the right leg is a path that winds up to the apex. A low amber sun sits between the legs. It says: a path, upward movement, a sunrise, everyday progress. It deliberately avoids dumbbells, flexing arms and running figures.

Files in `apps/web/public/brand/` (regenerate with `npm run brand`):

| File | Use |
|---|---|
| `logo-primary-light-bg.svg/.png` | Mark + wordmark on light backgrounds |
| `logo-primary-dark-bg.svg/.png` | Mark + wordmark on dark backgrounds |
| `logo-primary-mono-dark.svg` | One-colour version for print or stamps |
| `logo-mark.svg`, `logo-mark-dark-bg.svg` | Standalone mark |
| `logo-mark-mono-dark.svg`, `logo-mark-mono-light.svg` | Standalone mono marks (sun drawn as a ring) |
| `app-icon.svg` | App icon source |
| `../favicon.svg`, `../icons/*.png`, `../apple-touch-icon.png` | Favicon, PWA and maskable icons |

Rules: keep clear space of at least the sun's diameter around the logo; do not recolour outside these variants; use the mark alone at sizes below about 120 px wide.

## Name and mark: what was checked

Checked on 2026-12-31: one web search for "ADAYVO app brand". No result used the exact name. Similar names appeared and were not assessed legally: ADAY (a calendar app on Product Hunt), Dayven (a planner app on Google Play), Dayful (a routine and habit app on the App Store), plus unrelated trademark filings for MYADVO and ADAYA.

**Not checked:** official trademark databases (WIPO Global Brand Database, USPTO, UK IPO, the Pakistan IPO), app-store search by name, domain and social-handle availability, and visual similarity of the mark to existing logos (a text search cannot verify that). **This is not a trademark clearance.** Do not claim the name or mark is unique; have a proper search done before public launch and before the Play Store listing.
