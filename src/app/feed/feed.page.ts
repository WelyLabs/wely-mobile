import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  IonContent,
  IonHeader,
  IonLabel,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import type { ReunionCandidate } from '../models/friendship-insights.model';
import { reunionLine } from '../models/friendship-insights.model';
import type { FeedEvent } from '../services/event.service';
import { EventService } from '../services/event.service';
import { FriendshipInsightsService } from '../services/friendship-insights.service';
import { AvatarComponent } from '../ui/avatar.component';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { EventCardComponent } from '../ui/event-card.component';
/** What friends and the public are up to: as a feed, or on a map. */
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { NotificationBellComponent } from '../ui/notification-bell.component';
import { OutingService } from '../ui/outing.service';
import { PeopleService } from '../ui/people.service';

import { EventsMapComponent } from './events-map.component';
import { feedSections } from './feed';

@Component({
  selector: 'app-feed',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'feed.page.html',
  styleUrls: ['feed.page.scss'],
  imports: [
    AvatarComponent,
    EmptyStateComponent,
    EventCardComponent,
    EventsMapComponent,
    IonContent,
    IonHeader,
    IconComponent,
    IonLabel,
    IonRefresher,
    IonRefresherContent,
    IonSegment,
    IonSegmentButton,
    NotificationBellComponent,
  ],
})
export class FeedPage {
  private readonly events = inject(EventService);
  private readonly insights = inject(FriendshipInsightsService);
  private readonly outing = inject(OutingService);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);

  readonly mode = signal<'feed' | 'map'>('feed');
  private readonly feed = toSignal(this.events.feedEvents$, { initialValue: [] });
  private readonly subscribed = toSignal(this.events.subscribedEvents$, { initialValue: [] });
  readonly reunions = signal<ReunionCandidate[]>([]);
  readonly joining = signal(new Set<string>());

  readonly upcoming = computed(() => this.feed().filter((e) => e.endDate >= new Date()));
  readonly sections = computed(() => feedSections(this.upcoming()));
  readonly joined = computed(() => new Set(this.subscribed().map((e) => e.id)));
  readonly line = reunionLine;

  constructor() {
    this.load();
  }

  ionViewWillEnter(): void {
    this.events.refreshEvents();
  }

  async load(event?: { target: { complete(): void } }): Promise<void> {
    this.events.refreshEvents();
    // Without them, the feed shows as before.
    this.reunions.set((await firstValueFrom(this.insights.getReunions()).catch(() => [])).slice(0, 3));
    event?.target.complete();
  }

  async join(event: FeedEvent, click: Event): Promise<void> {
    click.stopPropagation();
    this.joining.update((ids) => new Set(ids).add(event.id));
    try {
      await firstValueFrom(this.events.toggleSubscriptionById(event.id));
      this.events.refreshEvents();
    } finally {
      this.joining.update((ids) => {
        const next = new Set(ids);
        next.delete(event.id);
        return next;
      });
    }
  }

  async propose(candidate: ReunionCandidate): Promise<void> {
    const created = await this.outing.propose(candidate.friendId);
    if (created) {
      // Planned: no need to suggest them again here.
      this.reunions.update((list) => list.filter((c) => c.friendId !== candidate.friendId));
      this.events.refreshEvents();
      this.nav.event(created.id);
    }
  }

  async later(candidate: ReunionCandidate): Promise<void> {
    await firstValueFrom(this.insights.dismissReunion(candidate.friendId)).catch(() => undefined);
    this.reunions.update((list) => list.filter((c) => c.friendId !== candidate.friendId));
  }
}
