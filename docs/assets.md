# Visual assets and licensing

| Asset | Source | License / basis |
| --- | --- | --- |
| Icons | [Lucide](https://lucide.dev) (`lucide-react`) | ISC license |
| Field graphics (hero backgrounds, mini field, live field) | Drawn in code: `apps/web/src/components/field-art.tsx` | Original work, no third-party rights |
| Team logos | ESPN CDN (`a.espncdn.com`) via provider data | NFL/club trademarks, used only to identify the team (nominative use) |
| Player headshots | Provider data (`static.www.nfl.com`, ESPN) | Used to identify the player; replaced by initials when missing |
| Brand logo | `apps/web/public/logo.svg` | Superbowl.gg |
| Game and Super Bowl event images | Original `ImageResponse` routes under `apps/web/src/app/games/[gameId]/opengraph-image.tsx` and `apps/web/src/app/super-bowl/opengraph-image.tsx` | Original code-drawn artwork; no third-party stadium photos |
| Venue addresses for JSON-LD | Curated factual data in `apps/web/src/lib/venue-locations.ts` from ESPN core venue records and the linked reference/official venue pages, reviewed 2026-12-19 | Factual address data with source URLs maintained beside each entry; no third-party images copied |

Rules for new imagery: prefer code-drawn SVG; otherwise use only images whose license allows commercial
use without attribution requirements we cannot meet (e.g. Unsplash/Pexels license) and record each file here
with its source URL. Do not use fan-art or user-uploaded images of unknown origin (the former TheSportsDB
hero photos were removed on 2026-12-01 for that reason).
