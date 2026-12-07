import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from '@angular/router';
import { provideRouter } from '@angular/router';

import { AuthService } from '../auth/auth.service';

import { authGuard } from './auth.guard';

describe('authGuard', () => {
  let auth: { isLoggedIn: ReturnType<typeof vi.fn>; startupFailed: ReturnType<typeof signal<boolean>> };
  const run = (url: string) =>
    TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    ) as Promise<boolean | UrlTree>;

  beforeEach(() => {
    auth = { isLoggedIn: vi.fn(), startupFailed: signal(false) };
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: auth }] });
  });

  it('lets a signed-in user through', async () => {
    auth.isLoggedIn.mockResolvedValue(true);
    expect(await run('/tabs/feed')).toBe(true);
  });

  it('sends a signed-out visitor to the welcome screen, with the way back', async () => {
    auth.isLoggedIn.mockResolvedValue(false);
    expect(String(await run('/tabs/feed?x=1'))).toBe('/login?target=%2Ftabs%2Ffeed%3Fx%3D1');
  });

  it('shows the welcome screen, without asking Auth0 again, once its startup failed', async () => {
    auth.startupFailed.set(true);
    expect(String(await run('/tabs/calendar'))).toBe('/login?target=%2Ftabs%2Fcalendar');
    expect(auth.isLoggedIn).not.toHaveBeenCalled();
  });
});
