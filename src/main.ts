import { registerLocaleData } from '@angular/common';
import { HTTP_INTERCEPTORS, provideHttpClient, withInterceptorsFromDi } from '@angular/common/http';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID, provideAppInitializer } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { AuthHttpInterceptor, provideAuth0 } from '@auth0/auth0-angular';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { auth0Config, initializeAuth } from './app/core/auth/auth-init.factory';
import { SessionInterceptor } from './app/core/interceptors/session.interceptor';

registerLocaleData(localeFr);

// As wely-web's app.config, with Ionic's router strategy and look on top.
bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    { provide: LOCALE_ID, useValue: 'fr-FR' },
    // One look on iOS and Android: Wely's own, as wely-web draws it on phones, over Ionic's plain
    // (md) components. setInput: modal componentProps reach signal inputs instead of overwriting them.
    provideIonicAngular({ mode: 'md', useSetInputAPI: true }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptorsFromDi()),
    provideAuth0(auth0Config()),
    provideAppInitializer(initializeAuth),
    // First, so it also sees the token errors raised by the Auth0 interceptor behind it.
    { provide: HTTP_INTERCEPTORS, useClass: SessionInterceptor, multi: true },
    { provide: HTTP_INTERCEPTORS, useClass: AuthHttpInterceptor, multi: true },
  ],
});
