import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { friendsGoingLabel } from '../models/friendship-insights.model';
import type { FeedEvent } from '../services/event.service';

import { AvatarStackComponent } from './avatar-stack.component';
import { AvatarComponent } from './avatar.component';
import { capitalize, time } from './dates';
import { EventCoverComponent } from './event-cover.component';
import { IconComponent } from './icon.component';
import { PeopleService } from './people.service';

const VISIBILITY_ICONS: Record<string, string> = {
  PUBLIC: 'public',
  FRIENDS: 'group',
  PRIVATE: 'lock',
  COMMUNITY: 'groups',
};

/** An event as a card: cover or gradient, date block, title, where, who. */
@Component({
  selector: 'app-event-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, AvatarStackComponent, EventCoverComponent, IconComponent],
  template: `
    <app-event-cover [event]="event()" [height]="130">
      <div class="badge-date">
        <strong>{{ openPoll() ? '?' : event().startDate.getDate() }}</strong>
        <small>{{ openPoll() ? 'SONDAGE' : month() }}</small>
      </div>
    </app-event-cover>
    <div class="body">
      <h3>{{ event().title }}</h3>
      <p class="line">
        <app-icon [name]="openPoll() ? 'bar_chart' : 'schedule'" aria-hidden="true" />
        {{ when() }}
      </p>
      @if (event().location) {
        <p class="line ellipsis"><app-icon name="location_on" aria-hidden="true" />{{ event().location }}</p>
      }
      @if (going(); as label) {
        <p class="going" [class.close]="close()">
          @if (faces().length) {
            <app-avatar-stack [userIds]="faces()" [limit]="3" [size]="22" />
          }
          {{ label }}
        </p>
      }
      <div class="foot">
        <app-avatar [userId]="event().organizerId" [size]="20" />
        <span>par {{ people.name(event().organizerId) === 'Vous' ? 'vous' : people.name(event().organizerId) }}</span>
        @if (visibilityIcon(); as icon) {
          <app-icon [name]="icon" aria-hidden="true" />
        }
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      overflow: hidden;
      background: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--card-radius);
      box-shadow: 0 6px 14px rgba(0, 0, 0, 0.05);
    }
    .badge-date {
      position: absolute;
      top: 10px;
      left: 10px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-width: 46px;
      min-height: 46px;
      padding: 0 4px;
      border-radius: 12px;
      background: color-mix(in srgb, var(--bg-card) 92%, transparent);
      box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
      strong {
        font-size: 20px;
        line-height: 1;
        color: var(--ink);
      }
      small {
        font-size: 9px;
        font-weight: 700;
        color: var(--brand-orange);
      }
    }
    .body {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 14px;
    }
    h3 {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .line {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
      font-size: 15px;
      color: var(--ink-2);
      app-icon {
        flex: none;
      }
    }
    .going {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      font-size: 12px;
      font-weight: 600;
      color: var(--ink-2);
      &.close {
        background: var(--brand-gradient-x);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
      }
    }
    .foot {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-top: 2px;
      font-size: 12px;
      color: var(--ink-2);
      span {
        flex: 1;
      }
    }
  `,
})
export class EventCardComponent {
  readonly people = inject(PeopleService);
  readonly event = input.required<FeedEvent>();

  readonly openPoll = computed(() => this.event().poll?.status === 'OPEN');
  readonly month = computed(() =>
    new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(this.event().startDate).replace('.', '').toUpperCase(),
  );
  readonly when = computed(() => {
    if (this.openPoll()) return 'Date en cours de sondage';
    const day = capitalize(new Intl.DateTimeFormat('fr-FR', { weekday: 'long' }).format(this.event().startDate));
    return this.event().allDay ? `${day} · Toute la journée` : `${day} ${time(this.event().startDate)}`;
  });
  readonly going = computed(() =>
    this.event().kind === 'BIRTHDAY'
      ? null
      : friendsGoingLabel(this.event().friendsGoing, this.event().friendsGoingCount),
  );
  readonly faces = computed(() => (this.event().friendsGoing ?? []).map((f) => f.userId));
  readonly close = computed(() => (this.event().friendsGoing ?? []).some((f) => f.closeness !== 'FRIEND'));
  readonly visibilityIcon = computed(() => VISIBILITY_ICONS[this.event().visibility ?? '']);
}
