# oauth2 Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-12-22

## Active Technologies

- (001-keycloak-oauth2-pkce-login)

## Project Structure

```text
backend/     # Spring Boot — confidential OIDC client, PKCE, JWT issuer
frontend/    # Vanilla JS + nginx — login page + dashboard
specs/       # Feature specifications
e2e-tests/   # End-to-end tests
```

## Configuration

### Environment Variables

```env
KEYCLOAK_CLIENT_ID=oauth2-example
KEYCLOAK_CLIENT_SECRET=<from Keycloak admin console>
KEYCLOAK_ISSUER_URI=https://auth.brunorozendo.dev/realms/master
JWT_SECRET=<at least 32 bytes>
```

### Keycloak Client

- Client ID: `oauth2-example`
- Client type: Confidential (has client_secret)
- Standard flow: enabled
- PKCE: S256 enforced
- Redirect URIs: `https://backend.brunorozendo.dev/login/oauth2/code/keycloak`, `http://localhost:9103/login/oauth2/code/keycloak`

## Commands

```bash
# Local dev
docker compose up --build

# Backend only
cd backend && ./gradlew bootRun
```

## Code Style

: Follow standard conventions

## Recent Changes

- 001-keycloak-oauth2-pkce-login: Migrated from Google to self-hosted Keycloak (auth.brunorozendo.dev)

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
