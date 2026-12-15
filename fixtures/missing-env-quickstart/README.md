# Acme Edge API — Getting Started

Get a local Acme Edge server running in under two minutes.

## 1. Install dependencies

Install the workspace dependencies using npm:

```bash
npm install
```

## 2. Build the project

Compile the runtime manifest:

```bash
npm run build
```

## 3. Start the local server

Launch the HTTP server locally:

```bash
npm start
```

## 4. Verify health endpoint

Confirm the service responds on port 3000:

```bash
curl -fsS http://127.0.0.1:3000/health
```
