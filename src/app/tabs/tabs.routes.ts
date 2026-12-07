import type { Routes } from '@angular/router';

import { TabsPage } from './tabs.page';

/** Every screen one can push from any tab, as wely-ios' `Route`. */
const shared: Routes = [
  { path: 'event/:id', loadComponent: () => import('../events/event-detail.page').then((m) => m.EventDetailPage) },
  { path: 'event/:id/expenses', loadComponent: () => import('../events/expenses.page').then((m) => m.ExpensesPage) },
  { path: 'person/:id', loadComponent: () => import('../social/person.page').then((m) => m.PersonPage) },
  { path: 'person/:id/memories', loadComponent: () => import('../social/memories.page').then((m) => m.MemoriesPage) },
  { path: 'community/:id', loadComponent: () => import('../communities/community.page').then((m) => m.CommunityPage) },
  {
    path: 'invitation/:token',
    loadComponent: () => import('../communities/invitation.page').then((m) => m.InvitationPage),
  },
  {
    path: 'notifications',
    loadComponent: () => import('../profile/notifications.page').then((m) => m.NotificationsPage),
  },
  { path: 'preferences', loadComponent: () => import('../profile/preferences.page').then((m) => m.PreferencesPage) },
];

const tab = (path: string, root: Routes[number]['loadComponent']): Routes[number] => ({
  path,
  children: [{ path: '', loadComponent: root }, ...shared],
});

export const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      tab('calendar', () => import('../calendar/calendar.page').then((m) => m.CalendarPage)),
      tab('feed', () => import('../feed/feed.page').then((m) => m.FeedPage)),
      tab('messages', () => import('../messages/messages.page').then((m) => m.MessagesPage)),
      tab('social', () => import('../social/social.page').then((m) => m.SocialPage)),
      tab('profile', () => import('../profile/profile.page').then((m) => m.ProfilePage)),
      { path: '', redirectTo: '/tabs/calendar', pathMatch: 'full' },
    ],
  },
  { path: '', redirectTo: '/tabs/calendar', pathMatch: 'full' },
];
