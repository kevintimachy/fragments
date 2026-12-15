# Fragments

Fragments is a REST API, written in Node.js and Express, that lets authenticated users create, list, retrieve, update, convert and delete small pieces of content ("fragments"): plain text, Markdown, HTML, CSV, JSON, YAML and images (PNG, JPEG, WebP, GIF, AVIF).

- Users sign in with **Amazon Cognito** (Bearer JWT) in production, or with **HTTP Basic Auth** in development and testing.
- Fragment metadata is stored in **Amazon DynamoDB** and fragment data in **Amazon S3**. When no AWS region is configured, the service falls back to an in-memory store.
- It runs on **Amazon ECS (Fargate)** behind an Application Load Balancer, and is deployed automatically from git tags by GitHub Actions.
- For privacy, the service never stores a user's email address: each fragment's owner is identified by the SHA-256 hash of that email.

## Contents

- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [API reference](#api-reference)
- [Data model](#data-model)
- [Running with Docker](#running-with-docker)
- [Testing](#testing)
- [CI/CD](#cicd)
- [Project structure](#project-structure)

## Tech stack

| Area           | Technology                                                    |
| -------------- | ------------------------------------------------------------- |
| Runtime        | Node.js, Express 5                                            |
| Authentication | Passport, `aws-jwt-verify` (Cognito), `http-auth` (Basic)     |
| Storage        | Amazon DynamoDB (metadata), Amazon S3 (data), in-memory store |
| Security       | Helmet, CORS, gzip/deflate compression                        |
| Conversion     | `sharp` (images), `markdown-it`, `csv-parse`, `js-yaml`       |
| Logging        | Pino, `pino-http`, `pino-pretty`, Amazon CloudWatch Logs      |
| Testing        | Jest, Supertest (unit), Hurl (integration)                    |
| Delivery       | Docker, GitHub Actions, Docker Hub, Amazon ECR, Amazon ECS    |

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 22 or newer, and npm
- [Docker](https://www.docker.com/) and Docker Compose, for containers and integration tests
- [AWS CLI](https://aws.amazon.com/cli/), to create local S3 and DynamoDB resources

### Install and run

```sh
npm install
npm run dev
```

The server listens on `http://localhost:8080` by default. Check that it is running:

```sh
curl -i http://localhost:8080/
```

The server will not start until authentication is configured; see [Configuration](#configuration).

## Configuration

The server reads its configuration from environment variables, loaded from a `.env` file in the project root. Never commit `.env`: it is listed in `.gitignore`.

### Server

| Variable              | Description                                                                            | Default        |
| --------------------- | -------------------------------------------------------------------------------------- | -------------- |
| `PORT`                | HTTP port to listen on.                                                                | `8080`         |
| `FRAGMENTS_LOG_LEVEL` | Pino log level: `debug`, `info`, `warn`, `error` or `silent`. `debug` pretty-prints.   | `info`         |
| `API_URL`             | Public base URL of the service, used to build the `Location` header for new fragments. | Request `Host` |
| `NODE_ENV`            | Set to `production` to disable HTTP Basic Auth.                                        | (unset)        |

### Authentication

Configure **exactly one** of the following. The server refuses to start if both, or neither, are set.

| Variable                | Description                                                                          |
| ----------------------- | ------------------------------------------------------------------------------------ |
| `AWS_COGNITO_POOL_ID`   | Amazon Cognito User Pool ID. Requires `AWS_COGNITO_CLIENT_ID`.                       |
| `AWS_COGNITO_CLIENT_ID` | Amazon Cognito App Client ID. The API expects Cognito **ID tokens**.                 |
| `HTPASSWD_FILE`         | Path to an `.htpasswd` file for HTTP Basic Auth. Ignored when `NODE_ENV=production`. |

### Storage

If `AWS_REGION` is set, the service uses S3 and DynamoDB; otherwise it uses an in-memory store, which is lost when the server stops.

| Variable                    | Description                                                                   |
| --------------------------- | ----------------------------------------------------------------------------- |
| `AWS_REGION`                | AWS region, for example `us-east-1`. Turns on AWS storage.                    |
| `AWS_S3_BUCKET_NAME`        | S3 bucket that holds fragment data.                                           |
| `AWS_DYNAMODB_TABLE_NAME`   | DynamoDB table that holds fragment metadata.                                  |
| `AWS_ACCESS_KEY_ID`         | Optional explicit credentials (local development, MiniStack, DynamoDB Local). |
| `AWS_SECRET_ACCESS_KEY`     | Optional explicit credentials, used together with `AWS_ACCESS_KEY_ID`.        |
| `AWS_S3_ENDPOINT_URL`       | Optional alternate S3 endpoint, for example MiniStack.                        |
| `AWS_DYNAMODB_ENDPOINT_URL` | Optional alternate DynamoDB endpoint, for example DynamoDB Local.             |

The DynamoDB table uses `ownerId` (string) as its partition key and `id` (string) as its sort key. S3 objects are stored at the key `<ownerId>/<id>`.

### Example `.env` for a deployment

```env
PORT=8080
FRAGMENTS_LOG_LEVEL=info
API_URL=https://fragments.example.com
AWS_COGNITO_POOL_ID=us-east-1_xxxxxxxxx
AWS_COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx
AWS_REGION=us-east-1
AWS_S3_BUCKET_NAME=my-fragments-bucket
AWS_DYNAMODB_TABLE_NAME=fragments
```

## Scripts

| Script                     | Description                                                                 |
| -------------------------- | --------------------------------------------------------------------------- |
| `npm start`                | Starts the server.                                                          |
| `npm run dev`              | Starts the server with `debug` logging and restarts it when `src/` changes. |
| `npm run debug`            | Same as `dev`, plus the Node.js inspector on port `9229`.                   |
| `npm run lint`             | Runs ESLint on `src/` and `tests/`.                                         |
| `npm run format`           | Formats `src/` and `tests/` with Prettier.                                  |
| `npm test`                 | Runs the Jest unit tests, using the settings in `env.jest`.                 |
| `npm run test:watch`       | Runs the unit tests in watch mode.                                          |
| `npm run coverage`         | Runs the unit tests with a coverage report (HTML report in `coverage/`).    |
| `npm run test:integration` | Runs the Hurl integration tests against a running server.                   |

To debug in VS Code, open **Run and Debug**, select **Debug via npm run debug**, and press **F5**. Don't also run `npm run debug` in a terminal, or the two servers will compete for the same port.

## API reference

### Overview

| Method   | Route                        | Auth | Description                                        |
| -------- | ---------------------------- | ---- | -------------------------------------------------- |
| `GET`    | `/`                          | No   | Health check.                                      |
| `POST`   | `/v1/fragments`              | Yes  | Creates a fragment from the request body.          |
| `GET`    | `/v1/fragments`              | Yes  | Lists the user's fragments.                        |
| `GET`    | `/v1/fragments/:id`          | Yes  | Returns a fragment's data, converted if requested. |
| `GET`    | `/v1/fragments/:id/info`     | Yes  | Returns a fragment's metadata.                     |
| `GET`    | `/v1/fragments/:id/metadata` | Yes  | Alias of `/v1/fragments/:id/info`.                 |
| `PUT`    | `/v1/fragments/:id`          | Yes  | Replaces a fragment's data (same type only).       |
| `DELETE` | `/v1/fragments/:id`          | Yes  | Deletes a fragment's data and metadata.            |

Users can only see and change their own fragments. A request for another user's fragment returns `404`.

### Authentication

Every `/v1/*` route requires an `Authorization` header:

```http
Authorization: Bearer <cognito-id-token>      # Amazon Cognito
Authorization: Basic <base64(email:password)> # HTTP Basic Auth (development only)
```

A missing or invalid credential returns `401 Unauthorized`.

### Responses

JSON responses share a common envelope.

Success:

```json
{
  "status": "ok"
}
```

Error:

```json
{
  "status": "error",
  "error": {
    "code": 404,
    "message": "Fragment not found"
  }
}
```

### Supported content types

| Type                                                               | Can be returned as                       |
| ------------------------------------------------------------------ | ---------------------------------------- |
| `text/plain`                                                       | `.txt`                                   |
| `text/markdown`                                                    | `.md`, `.html`, `.txt`                   |
| `text/html`                                                        | `.html`, `.txt`                          |
| `text/csv`                                                         | `.csv`, `.txt`, `.json`                  |
| `application/json`                                                 | `.json`, `.yaml`, `.txt`                 |
| `application/yaml`                                                 | `.yaml`, `.txt`                          |
| `image/png`, `image/jpeg`, `image/webp`, `image/gif`, `image/avif` | `.png`, `.jpg`, `.webp`, `.gif`, `.avif` |

Conversions use `markdown-it` (Markdown → HTML), `csv-parse` (CSV → JSON), `js-yaml` (JSON → YAML) and `sharp` (all image conversions). Converting any text type to `text/plain` returns the data unchanged.

Any other type, including other `text/*` subtypes, is rejected with `415`. A `charset` parameter is kept, for example `text/plain; charset=utf-8`. Request bodies may be up to **5 MB**.

---

### `GET /`

Health check. It needs no authentication and sends `Cache-Control: no-cache`.

**Response `200`**

```json
{
  "status": "ok",
  "description": "fragments service running",
  "author": "Kevin Timachy",
  "githubUrl": "https://github.com/kevintimachy/fragments",
  "version": "0.11.0",
  "timestamp": "2026-12-09T15:00:00.000Z",
  "hostname": "ip-172-31-6-188.us-east-2.compute.internal"
}
```

`hostname` is the machine that answered, so repeated requests through the load balancer show which ECS task handled each one.

---

### `POST /v1/fragments`

Creates a fragment. The raw request body is the fragment's data, and the `Content-Type` header is its type.

**Request**

```sh
curl -i \
  -u test-user1@fragments-testing.com:test-password1 \
  -H "Content-Type: text/plain" \
  -d "This is a fragment" \
  http://localhost:8080/v1/fragments
```

**Response `201`**

The `Location` header holds the URL of the new fragment (built from `API_URL`).

```http
Location: http://localhost:8080/v1/fragments/30a84843-0cd4-4975-95ba-b96112aea189
```

```json
{
  "status": "ok",
  "fragment": {
    "id": "30a84843-0cd4-4975-95ba-b96112aea189",
    "ownerId": "11d4c22e42c8f61feaba154683dea407b101cfd90987dda9e342843263ca420a",
    "created": "2026-12-09T15:00:00.000Z",
    "updated": "2026-12-09T15:00:00.000Z",
    "type": "text/plain",
    "size": 18
  }
}
```

**Errors**

| Status | Reason                                            |
| ------ | ------------------------------------------------- |
| `401`  | Missing or invalid credentials.                   |
| `413`  | Body larger than 5 MB.                            |
| `415`  | Missing, malformed or unsupported `Content-Type`. |

---

### `GET /v1/fragments`

Lists the authenticated user's fragments.

| Query parameter | Description                                       |
| --------------- | ------------------------------------------------- |
| `expand=1`      | Return full metadata objects instead of IDs only. |

**Request**

```sh
curl -u test-user1@fragments-testing.com:test-password1 http://localhost:8080/v1/fragments
```

**Response `200`**

```json
{
  "status": "ok",
  "fragments": ["30a84843-0cd4-4975-95ba-b96112aea189", "dad25b07-8cd6-498b-9aaf-46d358ea97fe"]
}
```

With `?expand=1`, each element of `fragments` is a full metadata object, as in the `POST` response.

A user with no fragments gets an empty array.

---

### `GET /v1/fragments/:id`

Returns a fragment's raw data. The format follows the request's `Accept` header:

- If the client accepts the fragment's own type, or sends no `Accept` header, the data is returned unchanged with its original `Content-Type`, charset included.
- If the client accepts only a supported conversion, the data is converted. For example, a `text/markdown` fragment requested with `Accept: text/html` is rendered to HTML, and a `image/png` fragment requested with `Accept: image/jpeg` is returned as a JPEG. `q` values in `Accept` are respected.

The response carries `Vary: Accept`.

**Request**

```sh
curl -H "Accept: text/html" \
  -u test-user1@fragments-testing.com:test-password1 \
  http://localhost:8080/v1/fragments/30a84843-0cd4-4975-95ba-b96112aea189
```

**Response `200`**: the fragment's data, with a matching `Content-Type`.

**Errors**

| Status | Reason                                                    |
| ------ | --------------------------------------------------------- |
| `401`  | Missing or invalid credentials.                           |
| `404`  | No fragment with this ID belongs to the user.             |
| `406`  | The fragment cannot be converted to any type in `Accept`. |

A `406` response reads `fragment cannot be returned as <Accept value>`.

---

### `GET /v1/fragments/:id/info`

Returns a fragment's metadata without its data. `/v1/fragments/:id/metadata` is an alias.

**Response `200`**

```json
{
  "status": "ok",
  "fragment": {
    "id": "30a84843-0cd4-4975-95ba-b96112aea189",
    "ownerId": "11d4c22e42c8f61feaba154683dea407b101cfd90987dda9e342843263ca420a",
    "created": "2026-12-09T15:00:00.000Z",
    "updated": "2026-12-09T15:00:00.000Z",
    "type": "text/plain",
    "size": 18
  }
}
```

**Errors:** `401` (unauthorized), `404` (fragment not found).

---

### `PUT /v1/fragments/:id`

Replaces a fragment's data. The `Content-Type` must match the fragment's existing type: a fragment's type cannot be changed after it is created.

**Request**

```sh
curl -i -X PUT \
  -u test-user1@fragments-testing.com:test-password1 \
  -H "Content-Type: text/plain" \
  -d "Updated fragment" \
  http://localhost:8080/v1/fragments/30a84843-0cd4-4975-95ba-b96112aea189
```

**Response `200`**: the updated metadata, with a new `updated` time and `size`.

```json
{
  "status": "ok",
  "fragment": {
    "id": "30a84843-0cd4-4975-95ba-b96112aea189",
    "ownerId": "11d4c22e42c8f61feaba154683dea407b101cfd90987dda9e342843263ca420a",
    "created": "2026-12-09T15:00:00.000Z",
    "updated": "2026-12-09T15:05:00.000Z",
    "type": "text/plain",
    "size": 16
  }
}
```

**Errors**

| Status | Reason                                            |
| ------ | ------------------------------------------------- |
| `400`  | `Content-Type` differs from the fragment's type.  |
| `401`  | Missing or invalid credentials.                   |
| `404`  | No fragment with this ID belongs to the user.     |
| `415`  | Missing, malformed or unsupported `Content-Type`. |

---

### `DELETE /v1/fragments/:id`

Deletes a fragment's data and its metadata.

**Request**

```sh
curl -i -X DELETE \
  -u test-user1@fragments-testing.com:test-password1 \
  http://localhost:8080/v1/fragments/30a84843-0cd4-4975-95ba-b96112aea189
```

**Response `204`**: no body.

**Errors:** `401` (unauthorized), `404` (fragment not found).

---

### Other errors

| Status | Reason                                                           |
| ------ | ---------------------------------------------------------------- |
| `404`  | Unknown route: `{"code": 404, "message": "Resource not found"}`. |
| `500`  | Unexpected server or storage error.                              |

## Data model

| Field     | Type   | Description                                                   |
| --------- | ------ | ------------------------------------------------------------- |
| `id`      | string | UUID generated by the server.                                 |
| `ownerId` | string | Hex-encoded SHA-256 hash of the owner's email.                |
| `created` | string | ISO 8601 creation time.                                       |
| `updated` | string | ISO 8601 time of the last change to the fragment.             |
| `type`    | string | Content type the fragment was created with, charset included. |
| `size`    | number | Data size in bytes.                                           |

## Running with Docker

### Build and run the image

The `Dockerfile` uses a multi-stage build that installs production dependencies only, runs as root (needed to listen on port 80 on ECS), uses `dumb-init` as PID 1, and defines a `HEALTHCHECK` on `GET /`.

```sh
docker build -t fragments:latest .
docker run --rm --env-file .env -p 8080:8080 fragments:latest
```

The image sets `NODE_ENV=production`, so it needs Cognito configuration: HTTP Basic Auth is disabled in production.

### Local stack with Docker Compose

`docker-compose.yml` starts the API with Basic Auth, together with local stand-ins for AWS:

| Service          | Port   | Purpose                            |
| ---------------- | ------ | ---------------------------------- |
| `fragments`      | `8080` | The API.                           |
| `ministack`      | `4566` | S3-compatible storage (MiniStack). |
| `dynamodb-local` | `8000` | DynamoDB Local, in memory.         |

```sh
docker compose up -d --build
./scripts/local-aws-setup.sh   # creates the `fragments` S3 bucket and DynamoDB table
```

Stop the stack with `docker compose down`.

## Testing

### Unit tests

Unit tests use Jest and Supertest and live in `tests/unit/`. They use Basic Auth and the in-memory store, so no AWS resources are needed. `npm run coverage` fails if line coverage drops below 85%.

```sh
npm test
npm run coverage
```

### Integration tests

Integration tests are [Hurl](https://hurl.dev/) files in `tests/integration/`. They run against the Docker Compose stack:

```sh
docker compose up -d --build
./scripts/local-aws-setup.sh
npm run test:integration
```

The Hurl files cover every route, with success and error cases, including PUT, DELETE, text conversions and image conversions (sample images are in `tests/integration/files/`). The same tests run in the CI workflow.

The test users are defined in `tests/.htpasswd`. For example, `test-user1@fragments-testing.com` with password `test-password1`.

## CI/CD

GitHub Actions workflows live in `.github/workflows/`.

| Workflow | Trigger                        | Jobs                                                                                                                                                 |
| -------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci`     | Push or pull request to `main` | ESLint, Hadolint (Dockerfile lint), unit tests, integration tests; then, if all pass, build and push the image to Docker Hub (`ktimachy/fragments`). |
| `cd`     | Push of a tag matching `v*`    | Build the image and push it to Amazon ECR, render `fragments-definition.json` with the new image, and deploy it to the ECS service.                  |

To release a version:

```sh
npm version minor    # bumps package.json and creates a tag, for example v0.12.0
git push --follow-tags
```

### Deployment on Amazon ECS

| Resource        | Name                                                               |
| --------------- | ------------------------------------------------------------------ |
| Cluster         | `fragments-cluster` (Fargate)                                      |
| Service         | `fragments-service`                                                |
| Task definition | `fragments-task` (container `fragments-container`, port 80)        |
| Load balancer   | `fragments-lb`, target group `fragments-tg` (health check `GET /`) |
| Logs            | CloudWatch log group `/ecs/fragments-task`                         |

The task definition is kept in `fragments-definition.json`. Its environment holds only non-secret settings (region, Cognito IDs, bucket and table names); the task gets AWS access through its IAM role. The CD workflow needs these GitHub repository secrets: `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. The AWS region is set in the workflow.

## Project structure

```text
fragments/
├── src/
│   ├── index.js              # Entry point: loads .env, crash logging, starts server
│   ├── server.js             # HTTP server with graceful shutdown
│   ├── app.js                # Express app: middleware, routes, error handling
│   ├── logger.js             # Pino logger
│   ├── response.js           # Success/error response helpers
│   ├── hash.js               # SHA-256 email hashing
│   ├── auth/                 # Cognito and Basic Auth strategies
│   ├── routes/
│   │   ├── index.js          # Health check, mounts /v1
│   │   └── api/              # /v1/fragments route handlers
│   └── model/
│       ├── fragment.js       # Fragment class: validation, storage, conversion
│       └── data/
│           ├── aws/          # S3 + DynamoDB back end
│           └── memory/       # In-memory back end
├── tests/
│   ├── unit/                 # Jest unit tests
│   ├── integration/          # Hurl integration tests
│   └── .htpasswd             # Test users for Basic Auth
├── scripts/
│   └── local-aws-setup.sh    # Creates local S3 bucket and DynamoDB table
├── .github/workflows/        # ci.yml and cd.yml
├── Dockerfile
├── docker-compose.yml
├── fragments-definition.json # ECS task definition used by the CD workflow
└── env.jest                  # Environment for unit tests
```

## License

UNLICENSED. All rights reserved.
