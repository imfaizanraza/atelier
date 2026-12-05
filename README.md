# Atelier

> Your inspiration. Your fit. Your creation.

Atelier is a full-stack custom tailoring marketplace prototype that bridges saved fashion inspiration (editorial looks, Pinterest moodboards, and reference photos) with bespoke garment creation. It solves the fragmented workflow of sending scattered screenshots over chat—giving customers a single workspace to upload references, capture garment preferences, explore studio portfolios, compare quotes, and track order stages.

---

## Key Features

- **Curated Fashion Discovery** — Browse and filter curated looks by category or search term, and save favorites locally (`/discover`).
- **Customer Authentication & Profiles** — Email/password registration, login, email-confirmation handling, persistent sessions, and logout (`/auth`).
- **Outfit Inspiration Uploads** — Drag-and-drop or multi-file upload (up to 4 JPEG/PNG/WebP images, 5 MB max each) with live previews, replacement, removal, and validation (`/upload`).
- **Custom Creation Request Submission** — Capture outfit title, category, fit preference, budget range, timeline, and styling notes; supports prefilling from curated looks (`?look=`).
- **Demo Tailor Directory & Portfolios** — Browse illustrative Bengaluru tailoring studios and view studio portfolios (`/tailors`, `/tailors/$slug`).
- **Preferred Tailor Selection** — Select a demo studio from the directory to carry into `/upload?tailor=<slug>` and associate it as `preferred_tailor_id` on cloud requests (or local metadata for guests).
- **Illustrative Quotations (Accept / Reject)** — Review deterministic INR demo quotations per request, reject individual quotes, or accept one quote to create a single demo order (`/orders`).
- **Demo Order Tracking & Progression** — Track accepted demo orders through `Confirmed → In Production → Trial → Ready → Completed` across `Active` and `Completed` tabs.
- **Customer Request & Order History** — View authenticated cloud requests (with signed image URLs), guest local drafts, and delete editable requests cleanly (`/orders`).
- **Profile Editing & Private Avatar Storage** — Edit display name, neighborhood, and style preferences in `public.profiles`, and upload a private avatar to `profile-avatars` (`/profile`).
- **Guest Browsing & Local Draft Persistence** — Browse without signing in; unfinished upload drafts (form fields, selected studio, and image blobs) persist across refreshes and catalog navigation via `localStorage` and `IndexedDB`.

---

## Screenshots

|                Home                |                  Discover                  |                     Tailor Profile                     |
| :--------------------------------: | :----------------------------------------: | :----------------------------------------------------: |
| ![Home](docs/screenshots/home.png) | ![Discover](docs/screenshots/discover.png) | ![Tailor Profile](docs/screenshots/tailor-profile.png) |

|                 Inspiration Upload                 |                 Orders & Tracking                 |
| :------------------------------------------------: | :-----------------------------------------------: |
| ![Inspiration Upload](docs/screenshots/upload.png) | ![Orders & Tracking](docs/screenshots/orders.png) |

---

## Technology Stack

- **Frontend & SSR**: React 19, TypeScript, Vite 7, TanStack Start, TanStack Router, TanStack Query
- **Styling & UI**: Tailwind CSS 4, shadcn/ui (Radix UI primitives), Lucide icons
- **Backend & Storage**: Supabase (PostgreSQL, Row Level Security, Email/Password Auth, Private & Public Storage)
- **Local Guest Persistence**: Browser `localStorage` + `IndexedDB`
- **Tooling & Deployment Target**: Bun, ESLint, Prettier, Cloudflare Workers (via Nitro / `@cloudflare/vite-plugin`)

---

## Architecture

Atelier runs a **dual-mode persistence model** so the app remains usable without authentication while providing real cloud persistence for signed-in customers:

- **Authenticated Customers**:
  - Auth sessions are managed by `@supabase/supabase-js` (`AuthProvider` in [src/components/AuthProvider.tsx](src/components/AuthProvider.tsx)), which hydrates `public.profiles` (provisioned by database trigger `handle_new_user()`) and resolves signed avatar URLs.
  - Creation requests write to `public.tailoring_requests` first, upload binaries to the private `inspiration-images` bucket (`{userId}/{requestId}/{uuid}.{ext}`), and record metadata in `public.request_images`. Any failure triggers rollback cleanup (removing uploaded Storage objects before deleting the parent request).
- **Guest Visitors**:
  - Guest browsing, saved looks, submitted local requests, and unfinished upload drafts are stored locally in `localStorage` and `IndexedDB` ([src/lib/atelier-store.ts](src/lib/atelier-store.ts)). Guest records are never automatically migrated or deleted upon sign-in.

---

## Demo vs. Real Functionality

| Area                                         | Backing                                                                                                   | Notes                                                                                                                             |
| :------------------------------------------- | :-------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------- |
| Customer auth, profiles & avatars            | **Real** (Supabase Auth, `public.profiles`, `profile-avatars`)                                            | Email/password signup, login, profile updates, and private avatar uploads.                                                        |
| Customer requests & inspiration images       | **Real** (`public.tailoring_requests`, `public.request_images`, `inspiration-images`)                     | Authenticated requests and private image blobs persist in PostgreSQL + Supabase Storage; guests use `localStorage` + `IndexedDB`. |
| Tailor profiles & portfolios                 | **Demo / Illustrative** (`tailor_studios` with `is_demo = true`, `maker_portfolio_items`)                 | Fictional Bengaluru studios (`Studio Kim`, `Thread & Form`, `Maison d'Artiste`) for portfolio demonstration.                      |
| Recommendations, quotations & order progress | **Demo / Illustrative** ([src/lib/atelier-demo.ts](src/lib/atelier-demo.ts), `atelier.demo-workflows.v1`) | Deterministic INR quotes, accept/reject state, and simulated stage progression (`Confirmed → Completed`).                         |

---

## Security

- **Row Level Security (RLS)**: Enabled across all 11 tables in `public` ([002_rls_policies.sql](supabase/migrations/002_rls_policies.sql)). Customers can read/edit only their own profiles, measurements, requests, and images.
- **Privilege & Transition Guards**: `SECURITY DEFINER` triggers (`SET search_path = public`) prevent customers from changing `profiles.role`, `tailoring_requests.assigned_tailor_id`, or `tailoring_requests.status` directly. Direct `INSERT`/`DELETE` on `public.orders` is revoked from `authenticated` and `anon`.
- **Private Storage & Signed URLs**: `inspiration-images` ([003_storage_policies.sql](supabase/migrations/003_storage_policies.sql)) and `profile-avatars` ([004_profile_avatars_storage.sql](supabase/migrations/004_profile_avatars_storage.sql)) are private (`public = false`, 5 MB limit, JPEG/PNG/WebP only), path-scoped to `auth.uid()`, and served via short-lived signed URLs.
- **Environment Variables**: Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are exposed to the browser (see [.env.example](.env.example)). `.env.local` and `.env` are excluded in [.gitignore](.gitignore), and no service-role key is used in frontend code.

---

## Getting Started

### Requirements

- [Bun](https://bun.sh)
- [Node.js](https://nodejs.org)

### Setup

1. Install dependencies using the lockfile:

   ```sh
   bun install --frozen-lockfile
   ```

2. Create `.env.local` from [.env.example](.env.example) and add your Supabase project URL and publishable key:

   ```sh
   cp .env.example .env.local
   ```

3. Start the local development server:

   ```sh
   bun run dev
   ```

---

## Available Scripts

| Command             | Description                                        |
| :------------------ | :------------------------------------------------- |
| `bun run dev`       | Start the Vite / TanStack Start development server |
| `bun run build`     | Build client and SSR bundles for production        |
| `bun run lint`      | Run ESLint across the codebase                     |
| `bunx tsc --noEmit` | Run strict TypeScript typechecking                 |
| `bun run format`    | Format files with Prettier                         |

---

## Project Structure

```text
├── docs/
│   ├── DATABASE_SCHEMA.md        # PostgreSQL tables, enums, and RLS rules
│   ├── PRD.md                    # Original product requirements & UI/UX vision
│   └── SUPABASE_SETUP.md         # Local and hosted Supabase setup guide
├── src/
│   ├── assets/                   # Bundled editorial & demo studio imagery
│   ├── components/               # AuthProvider, ThemeProvider, BottomDock, TopBar, ui/
│   ├── lib/
│   │   ├── atelier-cloud.ts      # Supabase cloud requests & signed URL helpers
│   │   ├── atelier-demo.ts       # Demo studios, recommendations & deterministic quotes
│   │   ├── atelier-store.ts      # Guest localStorage & IndexedDB persistence
│   │   └── supabase.ts           # SSR-safe Supabase browser/server client
│   └── routes/                   # /, /discover, /tailors, /tailors/$slug, /upload, /orders, /profile, /auth
├── supabase/
│   ├── migrations/               # 001–004 SQL schema, RLS, and storage policies
│   └── seed.sql                  # Idempotent catalog & demo studio seed data
├── .env.example                  # Public Supabase environment variable template
└── package.json
```

---

## Roadmap

### Implemented (Current Prototype)

- Customer email/password authentication and profile editing with private avatar storage
- Dual-mode inspiration upload (Supabase Storage for signed-in users, IndexedDB/localStorage for guests)
- Cross-navigation upload draft persistence (`localStorage` + `IndexedDB`)
- Demo tailor directory, portfolio detail pages, deterministic quotations, and demo order progression

### Planned (Future Phases)

- Real tailor onboarding, admin verification dashboard, and live maker-submitted quotations
- Real-time customer–tailor messaging and appointment scheduling
- Editable customer measurement ledger synced to `public.measurements`
- Payments/escrow, automated logistics, and Google OAuth / Phone OTP

---

## Product Requirements

- Original PRD and design vision: [docs/PRD.md](docs/PRD.md)
- Database schema reference: [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- Supabase setup & migration guide: [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md)
