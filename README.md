# Bunker

A shared space for two — built with Expo (React Native / Web) and a TanStack Start API backend.

## Structure

- `expo/` — Expo Router mobile and web application
- `src/` — TanStack Start API backend (`/api/public/*`)

## Development

Install dependencies in both the root and `expo/` directories, then run:

```sh
npm run dev
```

This starts both the API backend and the Expo web app together.

### Other scripts

- `npm run dev:api` — Start only the API backend
- `npm run dev:app` — Start only the Expo web app
- `npm run test` — Run unit tests
- `npm run build` — Build the API backend
