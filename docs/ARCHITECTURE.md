# Architecture

## Current state

The Next.js application contains pages, components, authentication integration and API routes. Prisma currently serves the existing application from frontend/prisma.

The backend directory contains a NestJS scaffold, a copy of the Prisma schema and migration history, and copied business helpers. The streak calculation is registered as a NestJS service. API endpoints have not been migrated.

## Target state

The frontend owns pages and components. The backend owns business API modules, Prisma and database access. Google sign-in remains in the frontend with JWT sessions. The frontend server communicates with the backend.

## Data continuity

The copied schema and migration files retain their original contents. No database commands were run. Existing user identity mapping must be resolved before switching traffic. Existing records reference the current User ID.
