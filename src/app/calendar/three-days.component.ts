import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';

import { addDays, sameDay, timeRange } from '../ui/dates';

import type { CalendarEntry } from './calendar';
import { layoutDay, occursOn } from './calendar';

const HOUR_PX = 56;
const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'short' });

/** Three days side by side on the hours, as wely-web's « 3 jours »; a tap on an empty slot asks for an event there. */
@Component({
  selector: 'app-three-days',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="heads">
      <span></span>
      @for (day of days(); track day.key) {
        <div class="head" [class.today]="day.today">
          <small>{{ day.weekday }}</small>
          <strong>{{ day.date.getDate() }}</strong>
        </div>
      }
    </div>
    @if (hasAllDay()) {
      <div class="all-day">
        <small>jour</small>
        @for (day of days(); track day.key) {
          <div class="cell">
            @for (entry of day.allDay; track entry.id) {
              <button class="chip" [class.mine]="entry.mine" (click)="open.emit(entry)">{{ entry.event.title }}</button>
            }
          </div>
        }
      </div>
    }
    <div class="grid" [style.height.px]="24 * hourPx">
      <div class="hours">
        @for (hour of hours; track hour) {
          <small [style.top.px]="hour * hourPx" [attr.data-hour]="hour">{{ hour }}:00</small>
        }
      </div>
      @for (day of days(); track day.key) {
        <div
          class="column"
          [class.today]="day.today"
          role="button"
          tabindex="0"
          [attr.aria-label]="'Nouvel événement le ' + day.weekday + ' ' + day.date.getDate()"
          (click)="tapSlot(day.date, $event)"
          (keydown.enter)="slotAtNine(day.date)"
        >
          @for (block of day.blocks; track block.entry.id) {
            <button
              class="block"
              [class.mine]="block.entry.mine"
              [class.tentative]="block.entry.tentative"
              [style.top.px]="(block.top / 60) * hourPx"
              [style.height.px]="(block.height / 60) * hourPx - 2"
              [style.left.%]="(block.lane / block.lanes) * 100"
              [style.width.%]="100 / block.lanes"
              (click)="open.emit(block.entry); $event.stopPropagation()"
            >
              <strong>{{ block.entry.tentative ? '? ' : '' }}{{ block.entry.event.title }}</strong>
              <small>{{ range(block.entry.start, block.entry.end) }}</small>
            </button>
          }
          @if (day.today) {
            <i class="now" [style.top.px]="nowTop()"></i>
          }
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      padding: 0 8px 96px 0;
    }
    .heads {
      position: sticky;
      top: 0;
      z-index: 2;
      background: var(--bg-canvas);
    }
    .heads,
    .all-day,
    .grid {
      display: grid;
      grid-template-columns: 48px repeat(3, 1fr);
    }
    .head {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 6px 0 10px;
      small {
        font-size: 13px;
        font-weight: 500;
        color: var(--ink-3);
        text-transform: uppercase;
      }
      strong {
        display: grid;
        place-items: center;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        font-size: 22px;
        font-weight: 600;
      }
      &.today strong {
        background: #ff3b30;
        color: #fff;
      }
    }
    .all-day {
      padding-bottom: 6px;
      border-bottom: 1px solid var(--border);
      > small {
        padding: 4px 8px;
        font-size: 11px;
        color: var(--ink-3);
      }
      .cell {
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 0 2px;
      }
    }
    .chip {
      padding: 4px 6px;
      border: 0;
      border-radius: 8px;
      background: var(--brand-tint-orange);
      color: var(--ink);
      font: inherit;
      font-size: 11px;
      font-weight: 600;
      text-align: start;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      &.mine {
        background: var(--brand-tint);
      }
    }
    .grid {
      position: relative;
    }
    .hours {
      position: relative;
      small {
        position: absolute;
        right: 8px;
        transform: translateY(-50%);
        font-size: 12px;
        color: var(--ink-3);
      }
      small:first-child {
        display: none;
      }
    }
    .column {
      position: relative;
      border-inline-start: 1px solid var(--border);
      background: repeating-linear-gradient(
        to bottom,
        var(--border) 0,
        var(--border) 1px,
        transparent 1px,
        transparent ${HOUR_PX}px
      );
      &.today {
        background-color: color-mix(in srgb, #ff3b30 3%, transparent);
      }
    }
    .block {
      position: absolute;
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding: 4px 6px;
      overflow: hidden;
      border: 0;
      border-left: 3px solid var(--brand-orange);
      border-radius: 8px;
      background: color-mix(in srgb, var(--brand-orange) 14%, var(--bg-card));
      color: var(--ink);
      font: inherit;
      text-align: start;
      box-sizing: border-box;
      strong,
      small {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      strong {
        font-size: 12px;
        font-weight: 600;
        line-height: 1.2;
      }
      small {
        font-size: 11px;
        color: var(--ink-2);
      }
      &.mine {
        border-left-color: var(--brand-blue);
        background: color-mix(in srgb, var(--brand-blue) 14%, var(--bg-card));
      }
      &.tentative {
        border-left-style: dashed;
        opacity: 0.8;
      }
    }
    .now {
      position: absolute;
      left: 0;
      right: 0;
      height: 2px;
      background: #ff3b30;
      &::before {
        content: '';
        position: absolute;
        left: -5px;
        top: -4px;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #ff3b30;
      }
    }
  `,
})
export class ThreeDaysComponent {
  /** The first of the three days. */
  readonly start = input.required<Date>();
  readonly entries = input.required<CalendarEntry[]>();
  readonly open = output<CalendarEntry>();
  /** An empty slot tapped: its time, on the half hour. */
  readonly slot = output<Date>();
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  readonly hourPx = HOUR_PX;
  readonly hours = Array.from({ length: 24 }, (_, h) => h);
  readonly range = timeRange;
  readonly days = computed(() =>
    [0, 1, 2].map((offset) => {
      const date = addDays(this.start(), offset);
      return {
        date,
        key: date.getTime(),
        weekday: WEEKDAY.format(date),
        today: sameDay(date, new Date()),
        allDay: this.entries().filter((e) => e.allDay && occursOn(e, date)),
        blocks: layoutDay(this.entries(), date),
      };
    }),
  );
  readonly hasAllDay = computed(() => this.days().some((d) => d.allDay.length));
  readonly nowTop = computed(() => {
    const now = new Date();
    return ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR_PX;
  });

  constructor() {
    // Each new set of days opens on the morning, or on the hour before now when today is shown.
    effect(() => {
      const today = this.days().some((d) => d.today);
      untracked(() =>
        setTimeout(() => {
          const hour = today ? Math.max(0, new Date().getHours() - 2) : 8;
          this.host.nativeElement.querySelector(`[data-hour="${hour}"]`)?.scrollIntoView({ block: 'center' });
        }),
      );
    });
  }

  slotAtNine(day: Date): void {
    const at = new Date(day);
    at.setHours(9, 0, 0, 0);
    this.slot.emit(at);
  }

  tapSlot(day: Date, event: MouseEvent): void {
    const column = event.currentTarget as HTMLElement;
    const minutes = ((event.clientY - column.getBoundingClientRect().top) / HOUR_PX) * 60;
    const half = Math.floor(minutes / 30) * 30;
    const at = new Date(day);
    at.setHours(0, half, 0, 0);
    this.slot.emit(at);
  }
}
