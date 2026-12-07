import type { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: 'login', loadComponent: () => import('./login/login.page').then((m) => m.LoginPage) },
  {
    path: 'chat/:kind/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./chat/chat.page').then((m) => m.ChatPage),
  },
  { path: '', canActivate: [authGuard], loadChildren: () => import('./tabs/tabs.routes').then((m) => m.routes) },
];
