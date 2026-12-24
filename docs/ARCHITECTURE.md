# Architecture

## Current code

The Next.js 14 frontend contains pages, components and legacy API routes. Those routes still use Prisma directly. The frontend currently has no backendFetch helper.

The NestJS backend contains controllers for challenges, users, settings and push notifications, along with Prisma 6 and the migration history. Its global API prefix is /api.

## Challenge features

The backend challenge list accepts status, category, difficulty, q, page and limit. Pages default to 20 records and limit is capped at 100. Responses include items, total, page, limit and totalPages. GET /api/challenges/recent returns up to five solves ordered by solve date.

The frontend challenge form supports editing and the list includes filters and pagination. The dashboard includes a recent solves component. Connecting frontend requests to the NestJS API remains outstanding. The legacy frontend list route still has its original 200-record cap and does not support the new pagination or difficulty filter. The recent solves route is not available through the frontend yet.

## Data continuity

Preserve Prisma migration history and existing records. No database reset or migration is required for these feature changes.
