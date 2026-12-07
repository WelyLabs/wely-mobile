import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { FeedEvent } from '../services/event.service';

import { EventCoverComponent } from './event-cover.component';

/** An event as a picture: its cover (or colours), the title and a line over a dark fade, as wely-web's memories. */
@Component({
  selector: 'app-event-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EventCoverComponent],
  template: `
    <app-event-cover [event]="event()" [height]="height()">
      @if (badge()) {
        <span class="badge-pill">{{ badge() }}</span>
      }
      <span class="caption">
        <strong>{{ event().title }}</strong>
        <small>{{ line() }}</small>
      </span>
    </app-event-cover>
  `,
  styles: `
    :host {
      display: block;
      overflow: hidden;
      border-radius: 20px;
      cursor: pointer;
    }
    .caption {
      position: absolute;
      inset: auto 0 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 40px 14px 12px;
      background: linear-gradient(transparent, rgba(0, 0, 0, 0.6));
      color: #fff;
      strong {
        overflow: hidden;
        font-size: 17px;
        font-weight: 600;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      small {
        font-size: 13px;
        opacity: 0.9;
      }
    }
    .badge-pill {
      position: absolute;
      top: 10px;
      left: 10px;
      padding: 5px 10px;
      border-radius: 999px;
      background: color-mix(in srgb, var(--bg-card) 92%, transparent);
      color: var(--ion-color-primary);
      font-size: 12px;
      font-weight: 600;
    }
  `,
})
export class EventTileComponent {
  readonly event = input.required<FeedEvent>();
  readonly height = input(150);
  /** Under the title: when, or the month for a memory. */
  readonly line = input('');
  /** Over the picture, top left: « Demain », « Dans 3 jours »… */
  readonly badge = input<string | null>(null);
}
