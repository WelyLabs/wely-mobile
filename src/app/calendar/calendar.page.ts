import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonRefresher,
  IonRefresherContent,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { EventFormComponent } from '../events/event-form.component';
import type { BirthdayOccurrence } from '../models/birthday.model';
import { birthdayEmoji, birthdayTone, parseLocalDate } from '../models/birthday.model';
import type { FeedEvent } from '../services/event.service';
import { EventService } from '../services/event.service';
import type { CircleEntry } from '../services/friendship-insights.service';
import { FriendshipInsightsService } from '../services/friendship-insights.service';
import { AvatarComponent } from '../ui/avatar.component';
import { addDays, capitalize, sameDay, startOfDay, timeRange } from '../ui/dates';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { NotificationBellComponent } from '../ui/notification-bell.component';
import { PeopleService } from '../ui/people.service';

import { BirthdaySheetComponent } from './birthday-sheet.component';
import type { CalendarEntry } from './calendar';
import { calendarEntries, dayKey, monthGrid, occursOn, sortBirthdays } from './calendar';
import { ThreeDaysComponent } from './three-days.component';

const CIRCLE_KEY = 'wely.calendar.showsCircle';
const VIEW_KEY = 'wely.calendar.view';
const SHORT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const WEEKDAY_DAY_MONTH = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** The month at a glance, with the selected day's events underneath. */
@Component({
  selector: 'app-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'calendar.page.html',
  styleUrls: ['calendar.page.scss'],
  imports: [
    AvatarComponent,
    IonContent,
    IonFab,
    IonFabButton,
    IonHeader,
    IonHeader,
    IconComponent,
    IonRefresher,
    IonRefresherContent,
    NgTemplateOutlet,
    NotificationBellComponent,
    ThreeDaysComponent,
  ],
})
export class CalendarPage {
  private readonly events = inject(EventService);
  private readonly insights = inject(FriendshipInsightsService);
  private readonly modals = inject(ModalController);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);

  /** From a link: a day to show, and whose birthday surprise to prepare on it. */
  readonly date = input<string>();
  readonly surpriseFor = input<string>();

  readonly month = signal(startOfDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  readonly selected = signal(startOfDay(new Date()));
  /** The month grid, or three days on the hours; remembered on this device. */
  readonly view = signal<'month' | 'days'>(localStorage.getItem(VIEW_KEY) === 'days' ? 'days' : 'month');
  readonly forward = signal(true);
  readonly showsCircle = signal(localStorage.getItem(CIRCLE_KEY) === 'true');

  private readonly subscribed = toSignal(this.events.subscribedEvents$, { initialValue: [] });
  private readonly polls = signal<FeedEvent[]>([]);
  private readonly birthdays = signal(new Map<string, BirthdayOccurrence[]>());
  private readonly circle = signal<CircleEntry[]>([]);

  readonly weekdays = ['LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM', 'DIM'];
  readonly title = computed(() =>
    this.view() === 'days'
      ? `${capitalize(SHORT.format(this.selected()))} – ${capitalize(SHORT.format(addDays(this.selected(), 2)))}`
      : capitalize(MONTH.format(this.month())),
  );
  readonly dayTitle = computed(() => capitalize(WEEKDAY_DAY_MONTH.format(this.selected())));
  readonly entries = computed(() => calendarEntries(this.subscribed(), this.polls(), this.people.myId()));
  readonly grid = computed(() =>
    monthGrid(this.month()).map((day) => {
      const birthdays = this.birthdaysOn(day.date);
      return {
        ...day,
        key: day.date.getTime(),
        today: sameDay(day.date, new Date()),
        selected: sameDay(day.date, this.selected()),
        dots: this.entries()
          .filter((e) => occursOn(e, day.date))
          .slice(0, 3),
        tone: birthdays.length ? birthdayTone(birthdays[0]) : null,
        emoji: birthdays.length ? this.emoji(birthdays[0]) : null,
      };
    }),
  );
  readonly dayEntries = computed(() => this.entries().filter((e) => occursOn(e, this.selected())));
  readonly allDay = computed(() => this.dayEntries().filter((e) => e.allDay));
  readonly timed = computed(() => this.dayEntries().filter((e) => !e.allDay));
  readonly dayBirthdays = computed(() => this.birthdaysOn(this.selected()));
  readonly dayCircle = computed(() =>
    this.circle()
      .filter((e) => occursOn(e, this.selected()))
      .sort((a, b) => Number(a.allDay) - Number(b.allDay) || a.start.getTime() - b.start.getTime()),
  );
  readonly isToday = computed(() => sameDay(this.selected(), new Date()));

  readonly emoji = (b: BirthdayOccurrence): string => birthdayEmoji(birthdayTone(b));
  readonly tone = birthdayTone;
  readonly range = timeRange;

  constructor() {
    this.events.refreshEvents();
    this.loadPolls();
    effect(() => {
      const day = parseLocalDate(this.date());
      const honoree = this.surpriseFor();
      if (day) untracked(() => this.openLink(day, honoree));
    });
    // The birthdays and circle of the grid on screen.
    effect(() => {
      const grid = monthGrid(this.month());
      this.loadBirthdays(grid[0].date, addDays(grid[grid.length - 1].date, 1));
      if (this.showsCircle()) this.loadCircle(grid[0].date, addDays(grid[grid.length - 1].date, 1));
      else this.circle.set([]);
    });
  }

  ionViewWillEnter(): void {
    this.events.refreshEvents();
  }

  async refresh(event: { target: { complete(): void } }): Promise<void> {
    this.events.refreshEvents();
    await this.loadPolls();
    this.month.set(new Date(this.month()));
    event.target.complete();
  }

  showMonth(offset: number): void {
    const month = new Date(this.month().getFullYear(), this.month().getMonth() + offset, 1);
    this.forward.set(offset > 0);
    this.month.set(month);
    // Keep the selection in view: today when it is in that month, its first day otherwise.
    const today = startOfDay(new Date());
    this.selected.set(
      today.getMonth() === month.getMonth() && today.getFullYear() === month.getFullYear() ? today : month,
    );
  }

  setView(view: 'month' | 'days'): void {
    this.view.set(view);
    localStorage.setItem(VIEW_KEY, view);
  }

  /** The arrows: a month, or three days. */
  step(offset: number): void {
    if (this.view() === 'month') this.showMonth(offset);
    else this.select(addDays(this.selected(), offset * 3));
  }

  goToToday(): void {
    const today = startOfDay(new Date());
    this.month.set(new Date(today.getFullYear(), today.getMonth(), 1));
    this.selected.set(today);
  }

  select(day: Date): void {
    this.selected.set(startOfDay(day));
    if (day.getMonth() !== this.month().getMonth()) this.month.set(new Date(day.getFullYear(), day.getMonth(), 1));
  }

  toggleCircle(): void {
    this.showsCircle.update((shown) => !shown);
    localStorage.setItem(CIRCLE_KEY, String(this.showsCircle()));
  }

  readonly dragX = signal(0);
  readonly animating = signal(false);
  private swipeX = 0;
  private swipeY = 0;
  private horizontal = false;

  touchStart(event: TouchEvent): void {
    this.swipeX = event.touches[0].clientX;
    this.swipeY = event.touches[0].clientY;
    this.horizontal = false;
    this.animating.set(false);
  }

  touchMove(event: TouchEvent): void {
    const dx = event.touches[0].clientX - this.swipeX;
    const dy = event.touches[0].clientY - this.swipeY;
    if (!this.horizontal && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy)) this.horizontal = true;
    if (this.horizontal) this.dragX.set(dx);
  }

  touchEnd(event: TouchEvent): void {
    const dx = event.changedTouches[0].clientX - this.swipeX;
    if (this.horizontal && Math.abs(dx) > 60) this.slide(dx < 0 ? 1 : -1);
    else {
      this.animating.set(true);
      this.dragX.set(0);
    }
  }

  /** Out to the side it was pushed, then the next one in from the other side. */
  slide(direction: number): void {
    const width = window.innerWidth;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.step(direction);
      this.dragX.set(0);
      return;
    }
    this.animating.set(true);
    this.dragX.set(-direction * width);
    setTimeout(() => {
      this.step(direction);
      this.animating.set(false);
      this.dragX.set(direction * width);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          this.animating.set(true);
          this.dragX.set(0);
        }),
      );
    }, 180);
  }

  open(entry: CalendarEntry): void {
    this.nav.event(entry.event.id);
  }

  /** From the « + », on the selected day; from a slot of the three days, at its time. */
  async create(at?: Date): Promise<void> {
    const modal = await this.modals.create({
      component: EventFormComponent,
      componentProps: at ? { day: at, at } : { day: this.selected() },
    });
    await modal.present();
    const { data } = await modal.onWillDismiss<FeedEvent>();
    if (data) {
      this.events.refreshEvents();
      this.loadPolls();
      this.select(data.startDate);
    }
  }

  async openBirthday(birthday: BirthdayOccurrence): Promise<void> {
    const modal = await this.modals.create({
      component: BirthdaySheetComponent,
      componentProps: { occurrence: birthday },
      breakpoints: [0, 0.6],
      initialBreakpoint: 0.6,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss<{ action: 'organize' | 'open' | 'message'; eventId?: string }>();
    if (data?.action === 'open' && data.eventId) {
      this.events.refreshEvents();
      this.nav.event(data.eventId);
    } else if (data?.action === 'message') {
      this.nav.chat('friend', birthday.userId);
    } else if (data?.action === 'organize') {
      const form = await this.modals.create({
        component: EventFormComponent,
        componentProps: { surpriseFor: birthday },
      });
      await form.present();
      const created = (await form.onWillDismiss<FeedEvent>()).data;
      if (created) {
        this.events.refreshEvents();
        this.loadBirthdays(...this.gridRange());
        this.nav.event(created.id);
      }
    }
  }

  /** A link to a day, or to the surprise for a friend's birthday on it. */
  private async openLink(day: Date, honoreeId?: string): Promise<void> {
    this.select(day);
    if (!honoreeId) return;
    const list = await firstValueFrom(this.events.getMyBirthdays(day, addDays(day, 1))).catch(() => []);
    const birthday = list.find((b) => b.userId === honoreeId);
    // Someone was quicker: show their surprise rather than a form that would 409.
    if (birthday?.surprise) this.nav.event(birthday.surprise.eventId);
    else if (birthday) this.openBirthday(birthday);
  }

  private birthdaysOn(day: Date): BirthdayOccurrence[] {
    return sortBirthdays(this.birthdays().get(dayKey(day)) ?? []);
  }

  private gridRange(): [Date, Date] {
    const grid = monthGrid(this.month());
    return [grid[0].date, addDays(grid[grid.length - 1].date, 1)];
  }

  private async loadPolls(): Promise<void> {
    try {
      this.polls.set(await firstValueFrom(this.events.getMyPolls()));
    } catch {
      // A failing poll list leaves the fixed events shown, as on the web.
    }
  }

  private async loadBirthdays(from: Date, to: Date): Promise<void> {
    try {
      const list = await firstValueFrom(this.events.getMyBirthdays(from, to));
      const byDay = new Map<string, BirthdayOccurrence[]>();
      for (const b of list) byDay.set(b.date, [...(byDay.get(b.date) ?? []), b]);
      this.birthdays.set(byDay);
    } catch {
      // The calendar stays without them.
    }
  }

  private async loadCircle(from: Date, to: Date): Promise<void> {
    try {
      this.circle.set(await firstValueFrom(this.insights.getCircle(from, to)));
    } catch {
      this.circle.set([]);
    }
  }
}
