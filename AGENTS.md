# Repository Guidelines

## Project Structure & Module Organization

The application lives in `nextapp/`, a Next.js App Router project. Pages are in `nextapp/app/` (`page.tsx` for the expense list and `stats/page.tsx` for statistics); API route handlers are under `app/api/`. Reusable UI components are in `components/`, database and MinIO integrations in `lib/`, shared TypeScript models in `types/`, and static assets in `public/`. Repository-level architecture, setup, and feature notes are in `ARCHITECTURE.md`, `QUICKSTART.md`, and related Markdown files. The SQL migration at the root documents the status field change.

## Build, Test, and Development Commands

Run commands from `nextapp/`:

- `npm install` installs dependencies from the lockfile.
- `npm run dev` starts the local development server at `http://localhost:3000`.
- `npm run lint` runs ESLint using the Next.js Core Web Vitals and TypeScript configurations.
- `npm run build` creates a production build; `npm run start` serves that build.

There is currently no test script or test suite configured in `package.json`. Keep database and MinIO credentials in the local `.env.local` file; never commit secrets.

## Coding Style & Naming Conventions

Use TypeScript and follow the repository's strict TypeScript configuration. Match the existing 2-space JSON/config indentation and the surrounding TSX style. Use PascalCase for React component files and component names (for example, `EntryList.tsx`), camelCase for functions and values, and descriptive route segments under `app/api/`. Keep database access in `lib/` and shared data shapes in `types/`; avoid embedding credentials or connection logic in UI components. Run `npm run lint` before submitting changes.

## Testing Guidelines

No automated test framework or coverage target is currently configured. For UI changes, manually verify the affected page and its loading, empty, and error states. For API or persistence changes, check the relevant route against the configured PostgreSQL/MinIO services and update migration or setup documentation when needed.

## Commit & Pull Request Guidelines

Recent commits use short, informal, lowercase summaries (for example, `bug fix` and `add new entry`); no stricter convention is evident. Prefer a concise imperative subject that names the change. Pull requests should explain user-visible behavior and important implementation details, link related issues when available, list validation performed, and include screenshots for visual changes. Call out required environment variables or database migrations.
