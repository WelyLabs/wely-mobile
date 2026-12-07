import type { Environment } from './environment.model';

// shortcut: dev infra with wely-ios' Auth0 client, untested; set the real values when the device builds come.
export const environment: Environment = {
  production: true,
  apiUrl: 'https://dev-web.welylabs.app/api/v1',
  rsocketUrl: 'wss://dev-web.welylabs.app/rsocket',
  authDomain: 'auth.welylabs.app',
  authClientId: 'B13EYAgwz0taFojKXvElwbGUQfVkiNkS',
  authAudience: 'wely-api-dev',
  webUrl: 'https://dev-web.welylabs.app',
};
