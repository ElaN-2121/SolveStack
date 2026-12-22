# SolveStack

SolveStack tracks CTF practice, challenge notes and daily streaks.

## Project layout

- frontend/ contains the Next.js 14 application.
- backend/ contains the NestJS migration scaffold and a copy of the Prisma 6 schema and migration history.
- docs/ describes the architecture and remaining migration work.

## Migration status

The existing frontend still serves the application and its API routes. The NestJS backend is a scaffold and does not yet serve the application API. Keep using the existing frontend setup until the integration is complete.

## Existing application

Run from frontend/ using the existing local environment configuration.

```sh
npm install
npx prisma generate
npm run dev
```

Run tests with `npm test`.

## Backend scaffold

```sh
cd backend
npm install
npx prisma generate
npm run build
npm run dev
```

Database configuration belongs in a local .env file. Do not commit credentials. No database migration is required to build the scaffold.

## License

MIT
