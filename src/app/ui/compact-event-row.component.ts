import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { FeedEvent } from '../services/event.service';

import { timeRange } from './dates';
import { IconComponent } from './icon.component';
/** One line per event: date tile, title, place. */
@Component({
  selector: 'app-compact-event-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <span class="date">
      <strong>{{ poll() ? '?' : event().startDate.getDate() }}</strong>
      <small>{{ poll() ? 'SONDAGE' : month() }}</small>
    </span>
    <span class="grow">
      <strong class="ellipsis">{{ event().title }}</strong>
      <small class="muted">{{ poll() ? 'Date en sondage' : event().allDay ? 'Toute la journée' : hours() }}</small>
      @if (event().location) {
        <small class="muted ellipsis">{{ event().location }}</small>
      }
    </span>
    <app-icon name="chevron_right" class="faint" />
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px;
      border-radius: 14px;
      background: var(--bg-card);
      cursor: pointer;
    }
    .date {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-width: 46px;
      min-height: 46px;
      border-radius: 12px;
      background: var(--bg-subtle);
      strong {
        font-size: 20px;
        line-height: 1;
      }
      small {
        font-size: 9px;
        font-weight: 700;
        color: var(--brand-orange);
      }
    }
    .grow {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      small {
        font-size: 12px;
      }
    }
  `,
})
export class CompactEventRowComponent {
  readonly event = input.required<FeedEvent>();
  readonly poll = computed(() => this.event().poll?.status === 'OPEN');
  readonly month = computed(() =>
    new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(this.event().startDate).replace('.', '').toUpperCase(),
  );
  readonly hours = computed(() => timeRange(this.event().startDate, this.event().endDate));
}
