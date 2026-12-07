import { Injectable, inject } from '@angular/core';
import { NavController } from '@ionic/angular';

import { CallService } from '../services/call.service';

import { destinationOf } from './links';

const TABS = ['calendar', 'feed', 'messages', 'social', 'profile'] as const;
export type Tab = (typeof TABS)[number];

/**
 * Pushes a screen on the current tab's stack, as wely-ios' `Route`s do: `open('event', id)`
 * from the calendar lands on /tabs/calendar/event/:id. Conversations open over the tabs.
 */
@Injectable({ providedIn: 'root' })
export class NavService {
  private readonly nav = inject(NavController);
  private readonly calls = inject(CallService);

  currentTab(): Tab {
    const segment = location.pathname.split('/')[2];
    return (TABS as readonly string[]).includes(segment) ? (segment as Tab) : 'calendar';
  }

  open(...segments: string[]): void {
    this.nav.navigateForward(['/tabs', this.currentTab(), ...segments]);
  }

  /** A screen of another tab, on that tab's stack. */
  openIn(tab: Tab, ...segments: string[]): void {
    this.nav.navigateForward(['/tabs', tab, ...segments]);
  }

  event(id: string): void {
    this.open('event', id);
  }

  person(id: string, myId: string | null): void {
    if (id === myId) this.nav.navigateRoot('/tabs/profile');
    else this.open('person', id);
  }

  /** A conversation by id, with a friend, or an event's group. */
  chat(kind: 'conversation' | 'friend' | 'event', id: string): void {
    this.nav.navigateForward(['/chat', kind, id]);
  }

  /** A wely-web link (a notification's, a shared one): its screen, on the tab it belongs to. */
  openLink(link: string): boolean {
    const to = destinationOf(link);
    if (!to) return false;
    if ('chat' in to) this.chat('conversation', to.chat);
    else if ('call' in to) this.calls.join(to.call);
    else this.nav.navigateForward(['/tabs', to.tab, ...to.segments], { queryParams: to.query });
    return true;
  }

  back(): void {
    this.nav.back();
  }
}
