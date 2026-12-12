# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

## Implementation decisions

- **Order of work**: data tier first, then API, then frontend. Each layer must pass its own test suite before starting the next.
- **Data tier**: complete Mongoose schemas with required fields and validation for users, teams, activities and workouts. Keep the seed idempotent and preserve sentinel data.
- **Activities**: validate `userId` and `teamId` as well-formed IDs of existing records, answer with a 4xx (never a 500 from a cast error), and compute `points` and `occurredAt` on creation.
- **Teams**: keep submitted `name` and `mascot`; reject a team without a name with `400`.
- **Leaderboard**: aggregate activity points per team, sort highest first, return `teamName`, `totalPoints` and a 1-based `rank`.
- **Workout suggestions**: match the seeded user by email, base the first suggestion's `focus` and `reason` on the user's goal or recent activity, and return `404` for an unknown email.
- **Frontend**: use a shared API client with relative `/api` paths (proxied by Vite to port 8000), and implement loading, empty and accessible error states on every route.
- **Ports**: only 27017 (MongoDB), 8000 (Express) and 5173 (Vite).

## Test plan

- Baseline: data suite 4 failing, API suite 4 failing, frontend suite 15 failing.
- Run `npm run test:data --prefix octofit-tracker/backend` after the data tier changes.
- Run `npm run test:api --prefix octofit-tracker/backend` after the API changes.
- Run `npm test --prefix octofit-tracker/frontend` after the frontend changes.
- Finish with the backend and frontend builds, and confirm all suites are green.