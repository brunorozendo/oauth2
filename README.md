# OAuth2 + PKCE example (Keycloak + Spring Boot)

A small, complete login flow to learn OAuth 2.0 / OpenID Connect from:

- **Keycloak** (`https://auth.brunorozendo.dev`): the identity provider. It owns users and passwords.
- **backend/** (Spring Boot, port 9103): a *confidential client*. It runs the Authorization Code + PKCE flow with Keycloak, then issues its own JWT in an HttpOnly cookie.
- **frontend/** (static HTML/JS on nginx, port 8631): a login page and a dashboard that calls the backend.

Locally everything runs over HTTPS with certificates from your own local CA, just like production. The deep dive on each step is in [oauth2.md](oauth2.md).

## Run it locally

You need Docker (or Podman), OpenSSL, and internet access (Keycloak is remote). On Windows, run the commands in Git Bash, which ships with both bash and OpenSSL.

**1. Point the two local names at your machine.** Add this line to your hosts file:

```
127.0.0.1 local.frontend.brunorozendo.dev local.backend.brunorozendo.dev
```

- Linux / macOS: `/etc/hosts` (edit with `sudo`)
- Windows: `C:\Windows\System32\drivers\etc\hosts` (edit as Administrator)

Check it: `ping local.backend.brunorozendo.dev` must answer from `127.0.0.1`.

**2. Create the certificates.**

```bash
./certs/generate.sh
```

It follows the steps from [brunorozendo/self-signed-certificate](https://github.com/brunorozendo/self-signed-certificate): one CA (`certs/ca/ca.crt`), then one certificate for the backend and one for the frontend, both signed by that CA. Running it again keeps your CA and renews the two app certificates.

**3. Trust the local CA** (once per machine). See [Trust the local CA](#trust-the-local-ca) below. Only the CA needs installing: the app certificates are trusted because the CA signed them.

**4. Add the client secret.**

```bash
cp .env.example .env
# put the secret of the Keycloak client "oauth2-example-local" in KEYCLOAK_CLIENT_SECRET
```

**5. Start both apps.**

```bash
docker compose up --build        # or: podman compose up --build
```

The first build downloads Gradle and dependencies, so it takes a few minutes. It's ready when the log shows `Started OAuth2Application`.

**6. Log in.** Open https://local.frontend.brunorozendo.dev:8631 and click **Sign in with Keycloak**. The padlock should show no warning.

## Trust the local CA

Pick your system. Restart the browser afterwards.

| System | Command |
|---|---|
| Fedora / RHEL | `sudo cp certs/ca/ca.crt /etc/pki/ca-trust/source/anchors/oauth2-example-local-ca.pem && sudo update-ca-trust` |
| Debian / Ubuntu | `sudo cp certs/ca/ca.crt /usr/local/share/ca-certificates/oauth2-example-local-ca.crt && sudo update-ca-certificates` |
| macOS | `sudo security add-trusted-cert -d -r trustRoot -k /Library/Keychains/System.keychain certs/ca/ca.crt` |
| Windows (PowerShell as Administrator) | `certutil -addstore -f Root certs\ca\ca.crt` |

Browsers with their own certificate store:

- **Firefox**: Settings → Privacy & Security → Certificates → View Certificates → Authorities → Import `certs/ca/ca.crt`, and tick "Trust this CA to identify websites".
- **Chrome / Chromium on Linux**, if it still warns after the system step: `certutil -d sql:$HOME/.pki/nssdb -A -t "C,," -n oauth2-example-local-ca -i certs/ca/ca.crt` (from the `nss-tools` / `libnss3-tools` package).

> **Keep `certs/ca/ca.pkcs8` private.** Once your machine trusts the CA, anyone holding that key can make a certificate your browser accepts for *any* website. That is why each developer generates their own CA and nothing under `certs/` except the config files is committed. To undo: delete the file you copied and re-run `update-ca-trust` / `update-ca-certificates` (macOS: remove "OAuth2 Example Local CA" in Keychain Access; Windows: `certutil -delstore Root "OAuth2 Example Local CA"`).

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
| Frontend | https://local.frontend.brunorozendo.dev:8631 | https://frontend.brunorozendo.dev |
| Backend | https://local.backend.brunorozendo.dev:9103 | https://backend.brunorozendo.dev |
| Who serves TLS | the apps themselves, with `certs/` (Spring Boot `SERVER_SSL_*`, nginx `nginx.local-https.conf`) | the Cloudflare Tunnel; the apps behind it speak plain http |
| Certificate | your local CA (trusted only on your machine) | public (trusted everywhere) |
| Keycloak client | `oauth2-example-local` | `oauth2-example` |
| Auth cookie | `Secure; HttpOnly; SameSite=Lax` | same |

- The frontend picks its backend from the hostname in [frontend/src/js/config.js](frontend/src/js/config.js).
- The backend reads everything else from environment variables ([docker-compose.yml](docker-compose.yml), [application.yml](backend/src/main/resources/application.yml)).

Why the custom names instead of `localhost`? Keycloak only redirects to URIs registered on the client, and the frontend and backend share the parent domain `brunorozendo.dev`, which keeps the cookie same-site, just like production.

## Keeping the session alive

![Refresh and logout](diagrams/02-refresh-and-logout.svg)

Source: [diagrams/02-refresh-and-logout.puml](diagrams/02-refresh-and-logout.puml).

The access token lives 1 hour. The dashboard counts down, and at 0 (or when you click **Refresh Now**) it calls `POST /api/auth/session/refresh`. The backend reads the refresh token from its cookie and answers with a new pair of cookies.

| Cookie | Holds | Lifetime | Sent to |
|---|---|---|---|
| `AUTH_TOKEN` | access token (who you are) | 1 hour | every request to the backend (`Path=/`) |
| `REFRESH_TOKEN` | refresh token (permission to get a new access token) | 30 days | only `/api/auth/session/...` (`Path=/api/auth/session`) |

Things to notice:

- Both cookies are `HttpOnly`, so a script injected into the page (XSS) can't read and steal them. The dashboard only ever learns `expiresAt`.
- The refresh token stays out of normal API calls thanks to its `Path`. The less often a long-lived secret travels, the less often it can leak.
- Every refresh gives you a new refresh token too (rotation). The tokens carry a `typ` claim, so an access token pasted into the refresh cookie is rejected.
- Mobile and extension clients don't use cookies. They call the body-based `/api/auth/exchange` and `/api/auth/refresh` from `AuthExchangeController`.

Limits of this example, worth discussing:

- **Logging out doesn't revoke tokens.** The tokens are stateless JWTs, and the server keeps no list of them. Logout deletes the cookies from the browser, but a copied refresh token stays valid until it expires, and so does the previous one after a rotation. Real systems store a token id (`jti`) on the server to revoke tokens and to detect a reused one.
- **Logging out of the app doesn't log you out of Keycloak.** Keycloak keeps its own session, so the next "Sign in" comes straight back without asking for the password. That is single sign-on working as designed. A full logout also redirects to Keycloak's `end_session_endpoint`.

## Troubleshooting

- **"Your connection is not private" / `NET::ERR_CERT_AUTHORITY_INVALID`**: the CA isn't trusted yet (step 3), or the browser wasn't restarted, or it's Firefox/Chrome on Linux with their own store (see the bullets under the table).
- **`NET::ERR_CERT_COMMON_NAME_INVALID`**: you opened a name the certificate doesn't cover. Use exactly `local.frontend.brunorozendo.dev` / `local.backend.brunorozendo.dev`.
- **The dashboard loads, but the profile shows "Error loading profile"**: the browser trusts the frontend but not the backend yet. Open https://local.backend.brunorozendo.dev:9103/actuator/health once; it should load with no warning.
- **Backend exits with "Error reading certificate or key from file 'file:/certs/backend.crt'"** (caused by `FileNotFoundException`): step 2 was skipped. Run `./certs/generate.sh`.
- **Keycloak says "Invalid parameter: redirect_uri"**: the backend isn't on `https://local.backend.brunorozendo.dev:9103`. Open the frontend by that exact name and port, not `localhost` or `http://`.
- **Backend exits at startup** (other errors): it fetches Keycloak's discovery document on boot. Check `curl https://auth.brunorozendo.dev/realms/master/.well-known/openid-configuration`.
- **`set KEYCLOAK_CLIENT_SECRET in .env`**: step 4 was skipped.
- **Sent back to the login page with "Could not renew your session"** (`?error=token_refresh_failed`): the refresh request failed without a 401 (backend down, or a certificate error on the backend). Open https://local.backend.brunorozendo.dev:9103/actuator/health to check.
- **Sent back with "Your session has expired"** (`?error=session_expired`): normal after 30 days, after logout, or when you logged in before the refresh cookie existed. Sign in again.
- **Code change not showing up (Podman)**: `podman compose up --build` rebuilds the image but keeps the old container. Add `--force-recreate`. Docker Compose recreates on its own.
