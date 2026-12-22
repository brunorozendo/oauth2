# OAuth2 + PKCE example (Keycloak + Spring Boot)

A small, complete login flow to learn OAuth 2.0 / OpenID Connect from:

- **Keycloak** (`https://auth.brunorozendo.dev`): the identity provider. It owns users and passwords.
- **backend/** (Spring Boot, port 9103): a *confidential client*. It runs the Authorization Code + PKCE flow with Keycloak, then issues its own JWT in an HttpOnly cookie.
- **frontend/** (static HTML/JS on nginx, port 8631): a login page and a dashboard that calls the backend.

The deep dive on each step is in [oauth2.md](oauth2.md).

## Run it locally

You need Docker (or Podman) and internet access (Keycloak is remote).

**1. Point the two local names at your machine.** Add this line to your hosts file:

```
127.0.0.1 local.frontend.brunorozendo.dev local.backend.brunorozendo.dev
```

- Linux / macOS: `/etc/hosts` (edit with `sudo`)
- Windows: `C:\Windows\System32\drivers\etc\hosts` (edit as Administrator)

Check it: `ping local.backend.brunorozendo.dev` must answer from `127.0.0.1`.

**2. Add the client secret.**

```bash
cp .env.example .env
# put the secret of the Keycloak client "oauth2-example-local" in KEYCLOAK_CLIENT_SECRET
```

**3. Start both apps.**

```bash
docker compose up --build        # or: podman compose up --build
```

The first build downloads Gradle and dependencies, so it takes a few minutes.

**4. Log in.** Open http://local.frontend.brunorozendo.dev:8631 and click **Sign in with Keycloak**.

## What happens when you click the button

![Login with Authorization Code + PKCE](diagrams/01-login-flow.svg)

Source: [diagrams/01-login-flow.puml](diagrams/01-login-flow.puml). After editing it, re-render with `plantuml -tsvg diagrams/01-login-flow.puml`.

Things to notice:

- The browser never sees the `code_verifier` or the `client_secret`. Keycloak only hands out tokens to whoever proves both.
- `state` stops cross-site request forgery on the callback; `nonce` ties the ID token to this login.
- After login the frontend never talks to Keycloak. It uses the backend's cookie.
- Watch it live: browser DevTools → Network tab, with "Preserve log" on.

## Local vs production

| | Local | Production |
|---|---|---|
| Frontend | http://local.frontend.brunorozendo.dev:8631 | https://frontend.brunorozendo.dev |
| Backend | http://local.backend.brunorozendo.dev:9103 | https://backend.brunorozendo.dev |
| Keycloak client | `oauth2-example-local` | `oauth2-example` |
| Auth cookie `Secure` | off (`JWT_COOKIE_SECURE=false`, plain http) | on |

- The frontend picks its backend from the hostname in [frontend/src/js/config.js](frontend/src/js/config.js).
- The backend reads everything else from environment variables ([docker-compose.yml](docker-compose.yml), [application.yml](backend/src/main/resources/application.yml)).

Why the custom names instead of `localhost`? Keycloak only redirects to URIs registered on the client, and the frontend and backend share the parent domain `brunorozendo.dev`, which keeps the cookie same-site, just like production.

## Known issues

- **"Refresh Now" logs you out** (production too). The dashboard POSTs to `/api/auth/refresh` with no body, but that endpoint expects a refresh token in the body, which the cookie login never hands out. The backend answers 400 and the page goes back to the login. The automatic refresh at the end of the countdown (1 hour) does the same.

## Troubleshooting

- **Keycloak says "Invalid parameter: redirect_uri"**: the backend isn't on `http://local.backend.brunorozendo.dev:9103`. Open the frontend by that exact name and port, not `localhost`.
- **Back on the login page after signing in, with `?error=session_expired`**: the cookie was dropped. Check that `JWT_COOKIE_SECURE` is `false` locally.
- **Backend exits at startup**: it fetches Keycloak's discovery document on boot. Check `curl https://auth.brunorozendo.dev/realms/master/.well-known/openid-configuration`.
- **`set KEYCLOAK_CLIENT_SECRET in .env`**: step 2 was skipped.
- **Code change not showing up (Podman)**: `podman compose up --build` rebuilds the image but keeps the old container. Add `--force-recreate`. Docker Compose recreates on its own.
