# fragments

Back-end API for the Fragments microservice. It lets authenticated users create and retrieve small fragments of text, storing a SHA-256 hash of each user's email instead of the email itself.

## Prerequisites

- [Node.js](https://nodejs.org/) 22 or newer, and npm.

Install the project dependencies once after cloning the repository:

```sh
npm install
```

## Configuration

The server reads its configuration from environment variables, loaded from a `.env` file in the project root. `.env` is ignored by Git and must never be committed.

| Variable                | Purpose                                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `PORT`                  | HTTP port to listen on (default `8080`).                                                      |
| `FRAGMENTS_LOG_LEVEL`   | Pino log level: `debug`, `info` (default), `warn`, `error`, or `silent`.                      |
| `AWS_COGNITO_POOL_ID`   | Amazon Cognito User Pool ID. Use with `AWS_COGNITO_CLIENT_ID` for Bearer (JWT) authorization. |
| `AWS_COGNITO_CLIENT_ID` | Amazon Cognito App Client ID.                                                                 |
| `HTPASSWD_FILE`         | Path to an `.htpasswd` file for HTTP Basic Auth (development and tests only).                 |
| `API_URL`               | Public base URL of the service, used to build the `Location` header for new fragments.        |

Configure either Cognito or Basic Auth, never both. For example, on EC2:

```env
PORT=8080
FRAGMENTS_LOG_LEVEL=info
AWS_COGNITO_POOL_ID=us-east-2_xxxxxxxxx
AWS_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
API_URL=http://ec2-xx-xx-xx-xx.compute-1.amazonaws.com:8080
```

If `API_URL` is not set, the `Location` URL is built from the request's `Host` header.

## Scripts

| Script             | Purpose                                                                        |
| ------------------ | ------------------------------------------------------------------------------ |
| `npm start`        | Starts the server.                                                             |
| `npm run dev`      | Starts the server with `debug` logging and restarts it when `src/` changes.    |
| `npm run debug`    | Same as `dev`, plus the Node.js inspector on port `9229`.                      |
| `npm run lint`     | Runs ESLint on `src/` and `tests/`.                                            |
| `npm run format`   | Formats `src/` and `tests/` with Prettier.                                     |
| `npm test`         | Runs the Jest unit tests. Test configuration comes from `env.jest`.            |
| `npm run coverage` | Runs the unit tests and prints a coverage report (HTML report in `coverage/`). |

To debug in VS Code, open **Run and Debug**, select **Debug via npm run debug**, and press **F5**. Don't also run `npm run debug` in a terminal, or two servers will compete for the same port.

## API

All `/v1/*` routes require authorization (Cognito Bearer token or HTTP Basic Auth).

| Route                   | Description                                                    |
| ----------------------- | -------------------------------------------------------------- |
| `GET /`                 | Unauthenticated, non-cacheable health check.                   |
| `POST /v1/fragments`    | Creates a `text/plain` fragment from the raw request body.     |
| `GET /v1/fragments`     | Lists the user's fragment IDs (`?expand=1` for full metadata). |
| `GET /v1/fragments/:id` | Returns a fragment's data.                                     |

```sh
curl -i http://localhost:8080/
curl -i -u user1@email.com:password1 -H "Content-Type: text/plain" -d "This is a fragment" http://localhost:8080/v1/fragments
```
