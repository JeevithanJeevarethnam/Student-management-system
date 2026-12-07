# Student Management System

Vanilla JavaScript/Vite, Express 5 and MongoDB. The frontend is served by Nginx, which proxies `/api/` to `backend:5000`. The current frontend student directory still uses mock data; it has not been switched to the API. See `backend/COURSE_API.md`, `backend/DASHBOARD_API.md`, `backend/USER_API.md`, and `backend/SECURITY_TESTING.md` for API contracts and known limitations.

## Local setup

Install Node.js 20, Docker with Compose and Buildx. Copy `.env.example` to `.env`, replace `JWT_SECRET` with a random secret of at least 32 characters, and keep `.env` private. Run `docker compose up -d --build`. Frontend is at `http://localhost:5173`, direct backend at `http://localhost:5001`, and MongoDB binds to loopback port 27017. Health is available at `/api/health` through either HTTP service and returns 503 when MongoDB is disconnected. Stop services with `docker compose down` (do not add `-v`; that removes persistent data).

The local Compose MongoDB service is standalone and unauthenticated, for development only. Enrollment, student deletion, and user administration use transactions and require a replica set or sharded cluster. Configure a replica set before testing those operations. The named `mongodb_data` volume is retained by Compose; backing it up and planning migration is essential.

For Vite development, install dependencies with `npm ci` in both `backend` and `frontend`, configure `backend/.env` from its example, then run `npm run dev` in each directory. Ensure `MONGODB_URI` points to the intended database. The API client defaults to `http://localhost:5000` in Vite development and same-origin `/api` in production; `VITE_API_URL` can override it.

## Testing and CI

From `backend`, run `npm ci` and `npm test` or `npm run coverage`. Tests require an isolated local replica set named `rs0`, default port 27018; they create and remove only a randomly named test database. Setup details are in `backend/SECURITY_TESTING.md`. From `frontend`, run `npm ci` and `npm run build`.

Jenkins stages run checkout, environment checks, dependency installation, backend tests, production dependency audits, frontend build, Compose validation, multi-architecture builds, image publishing, and the disabled deployment stage. Test failures and failed audits stop subsequent stages. The test stage launches a disposable MongoDB container on a dynamically allocated loopback port and removes that container on exit; it never touches the application volume. Production dependency audits use `npm audit --omit=dev --audit-level=moderate`; review development dependencies separately with `npm audit`.

The agent needs Node.js 20, npm, Git, shell utilities, a running Docker daemon, Compose v2+, Buildx with a bootstrapped builder supporting `linux/amd64` and `linux/arm64` (native builders or registered QEMU/binfmt), network access to npm and Docker Hub, and permission to run containers. Configure Jenkins credentials `docker-hub-creds` (username/password or access token) and `Student-jwt-secret` (secret text, at least 32 characters). Multi-platform images are published under the Docker Hub credential username as `student-backend:<full-git-sha>` and `student-frontend:<full-git-sha>`; no mutable `latest` tag is published. Jenkins requires exclusive or trusted agents because build jobs can use the Docker daemon and see environment variables.

## Production configuration and future Azure deployment

Deployment is intentionally disabled in Jenkins. Before enabling it, provision an Azure VM and networking using reviewed Terraform configuration, secure state storage, an identity/service principal and its least-privilege access, a deployment target and credentials, DNS/TLS, backup and restore procedures, monitoring, and a tested deployment/smoke-test workflow. No Terraform infrastructure or Azure credentials are configured here. Restrict VM firewall access, terminate HTTPS, and avoid exposing the backend port publicly. The production Compose file preserves the host ports for compatibility; bind or firewall them appropriately.

For production, provide `DOCKER_IMAGE_NAMESPACE`, a verified immutable `IMAGE_TAG`, `CLIENT_URL`, `JWT_SECRET`, `MONGO_INITDB_ROOT_USERNAME`, `MONGO_INITDB_ROOT_PASSWORD`, and an authenticated `MONGODB_URI` (URL-encode credentials and include the correct `authSource`). Store them in a protected secret manager or restricted environment file; Compose environment variables can be visible to Docker administrators. The MongoDB container is not published on a host port, and its isolated internal network is shared only with the backend. Provision an application database user with minimum required permissions instead of using the root account in the URI.

The production Compose MongoDB service enables authentication on a **new** data directory using the root initialization variables. Those variables do not create or change users in an existing `mongodb_data` volume. Back up existing data and perform a reviewed MongoDB user/authentication migration; do not delete the volume. The provided production Compose MongoDB is still standalone. Migrate to a properly authenticated replica set (including secure member authentication and backups), or use a managed replica set, before enabling transaction-dependent functionality. MongoDB authentication alone does not supply encryption in transit; enable TLS as appropriate.

After a separately approved deployment, check `curl --fail https://YOUR_HOST/api/health`, verify the frontend responds, and perform an authenticated read and a controlled write/rollback on a dedicated smoke-test account and data. Deployment automation and these post-deployment smoke tests are not enabled until the target and credentials exist.

## Troubleshooting

- Health returns 503: inspect `docker compose logs backend mongodb`, check the MongoDB URI, credentials, and database availability. Do not print secrets into logs or tickets.
- Transactions fail: verify MongoDB is a replica set or sharded cluster, and that its advertised hostnames are reachable from the backend.
- MongoDB authentication fails after enabling production settings: initialization variables do not modify an existing volume; migrate users explicitly.
- CI fails on security scans: review `npm audit` output and update within compatible versions; do not use forced breaking upgrades blindly.
- Buildx fails for an architecture: inspect the builder and install/register emulation or use native nodes for both requested platforms.
- Missing accounts: initial administrator bootstrap and password reset are not yet implemented. Do not expose public registration to work around this limitation.
