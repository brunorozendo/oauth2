// config.js - Which backend this frontend talks to.
//
// The same static files are served in two places, so the backend URL is
// picked from the hostname the browser is on:
//
//   https://local.frontend.brunorozendo.dev:8631 ->  https://local.backend.brunorozendo.dev:9103
//   https://frontend.brunorozendo.dev            ->  https://backend.brunorozendo.dev
//
// Local dev needs both names in /etc/hosts pointing at 127.0.0.1 and the
// local CA trusted by your machine (see README).

const BACKENDS = {
    'local.frontend.brunorozendo.dev': 'https://local.backend.brunorozendo.dev:9103',
    'frontend.brunorozendo.dev': 'https://backend.brunorozendo.dev'
};

window.APP_CONFIG = {
    backendUrl: BACKENDS[window.location.hostname] || 'https://backend.brunorozendo.dev'
};
