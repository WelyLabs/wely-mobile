import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';

import { AuthService } from '../auth/auth.service';

/** Signed out, or Auth0 down: the welcome screen, which comes back to the route after signing in. */
export const authGuard: CanActivateFn = async (_route, state) => {
  // Both before the await: injection only works synchronously.
  const authService = inject(AuthService);
  const router = inject(Router);
  if (!authService.startupFailed() && (await authService.isLoggedIn())) {
    return true;
  }
  return router.createUrlTree(['/login'], { queryParams: { target: state.url } });
};
