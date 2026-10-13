# fragments

Back-end API for the Fragments service.

## Prerequisites

- [Node.js](https://nodejs.org/) 22 or newer. The development scripts use Node's built-in `--watch` and `--env-file` options.
- npm, which is installed with Node.js.

Install the project dependencies once after cloning the repository:

```sh
npm install
```

## Development environment

Create a `.env.debug` file in the project root before using the development or debug scripts:

```env
FRAGMENTS_LOG_LEVEL=debug
```

This file is development-specific and is loaded only by `npm run dev` and `npm run debug`.

### Public API URL

Set `API_URL` to the public base URL for the deployed service. `POST /v1/fragments`
uses it to create the absolute `Location` header for a newly created fragment:

```env
# Local development
API_URL=http://localhost:8080

# Example AWS deployment
# API_URL=https://your-api-id.execute-api.us-east-2.amazonaws.com
```

If `API_URL` is not set, the API builds the URL from the incoming request's `Host`
header, which keeps local and proxied requests working without extra configuration.

## Scripts

### Lint the source code

```sh
npm run lint
```

Runs ESLint against JavaScript files in `src/`. Run this before committing changes.

### Start the server

```sh
npm start
```

Starts the API normally on port `8080`. It does not reload when files change; stop it with `Ctrl+C` and run it again after making changes.

### Start in development/watch mode

```sh
npm run dev
```

Starts the API on port `8080`, loads `.env.debug`, and restarts the server whenever source files change. Stop it with `Ctrl+C`.

### Start in debug mode

```sh
npm run debug
```

The debug script starts the API on port `8080` in watch mode and opens the Node.js inspector on port `9229`.

For normal debugging, use VS Code to run it: open **Run and Debug**, select **Debug via npm run debug**, and press **F5**. This VS Code launch configuration runs the `debug` script and attaches the debugger automatically, so breakpoints work. Do not also run `npm run debug` manually in a terminal, because that would start a second server on the same port. Stop the debug session with the VS Code Stop button or `Ctrl+C`.

## API health check

Once the server is running, verify it with:

```sh
curl -i http://localhost:8080/
```
