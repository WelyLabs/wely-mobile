import type { Environment } from './environment.model';

// Local stack (`wely up`): gateway :8081 and the mock Auth0 on :8080, which accepts any client id.
export const environment: Environment = {
  production: false,
  apiUrl: 'http://localhost:8081/api/v1',
  rsocketUrl: 'ws://localhost:8081/rsocket',
  authDomain: 'http://localhost:8080',
  authClientId: 'wely-mobile-local',
  authAudience: 'wely-api-local',
  webUrl: 'http://localhost',
};
