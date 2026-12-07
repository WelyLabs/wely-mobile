import { HttpErrorResponse } from '@angular/common/http';
import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AlertController,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToggle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { allDayWireRange } from '../core/ui/all-day';
import { EVENT_IN_PAST_MESSAGE, isEventInPast, startsInPast } from '../core/ui/past-date';
import type { BirthdayOccurrence } from '../models/birthday.model';
import { parseLocalDate, surpriseDescription, surpriseTitle } from '../models/birthday.model';
import type { Community } from '../models/community.model';
import type { Coordinates } from '../models/place.model';
import { CommunityService } from '../services/community.service';
import type { EventCreateRequest, FeedEvent, FreeRange, Visibility } from '../services/event.service';
import { EventService } from '../services/event.service';
import { ScheduleService } from '../services/schedule.service';
import { addDays } from '../ui/dates';
import { fromInput, toDateInput, toLocalInput } from '../ui/form';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { PeopleService } from '../ui/people.service';

import { FreeSlotFinderComponent } from './free-slot-finder.component';
import { LocationFieldComponent } from './location-field.component';

interface Slot {
  start: string;
  end: string;
}

const HOUR = 3_600_000;

const VISIBILITIES: { value: Visibility; label: string; hint: string }[] = [
  { value: 'FRIENDS', label: 'Mes amis', hint: 'Vos amis le voient dans leur fil.' },
  { value: 'PUBLIC', label: 'Tout le monde', hint: 'Tout le monde peut le voir et le rejoindre.' },
  { value: 'PRIVATE', label: 'Sur invitation', hint: 'Seuls les participants le voient.' },
];

/** The chosen day at 19:00, or the next round hour when that is already past. */
export function defaultStart(day: Date, now = new Date()): Date {
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 19);
  if (start > now) return start;
  const next = new Date(now);
  next.setHours(now.getHours() + 1, 0, 0, 0);
  return next;
}

/**
 * Creating an event: a fixed date or a date poll, a place, who sees it. Opened as a modal; it
 * dismisses with the created event. A birthday surprise and « Proposer une sortie » prefill it.
 */
@Component({
  selector: 'app-event-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'event-form.component.html',
  styleUrls: ['event-form.component.scss'],
  imports: [
    FormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IconComponent,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToggle,
    IonToolbar,
    LocationFieldComponent,
  ],
})
export class EventFormComponent implements OnInit {
  private readonly events = inject(EventService);
  private readonly schedule = inject(ScheduleService);
  private readonly communities = inject(CommunityService);
  private readonly modals = inject(ModalController);
  private readonly alerts = inject(AlertController);
  private readonly nav = inject(NavService);
  private readonly people = inject(PeopleService);

  readonly day = input(new Date());
  /** A slot picked on the three days: the event starts there. */
  readonly at = input<Date>();
  /** A friend's birthday: the form opens as their surprise. */
  readonly surpriseFor = input<BirthdayOccurrence>();
  /** Publishing in this community, set by the community screen. */
  readonly communityId = input<string>();
  /** « Proposer une sortie »: the picked evenings, a poll from two. */
  readonly outing = input<FreeRange[]>();

  readonly visibilities = VISIBILITIES;
  readonly title = signal('');
  readonly isPoll = signal(false);
  readonly allDay = signal(false);
  readonly start = signal('');
  readonly end = signal('');
  readonly slots = signal<Slot[]>([]);
  readonly location = signal('');
  readonly coordinates = signal<Coordinates | null>(null);
  readonly details = signal('');
  readonly visibility = signal<Visibility>('FRIENDS');
  readonly publishIn = signal<string | null>(null);
  readonly myCommunities = signal<Community[]>([]);
  readonly conflicts = signal<FeedEvent[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');

  readonly conflictTitles = computed(() =>
    this.conflicts()
      .map((e) => e.title)
      .join(', '),
  );

  // Two-way bindings for the location field, onto the signals above.
  get locationModel(): string {
    return this.location();
  }
  set locationModel(value: string) {
    this.location.set(value);
  }
  get coordinatesModel(): Coordinates | null {
    return this.coordinates();
  }
  set coordinatesModel(value: Coordinates | null) {
    this.coordinates.set(value);
  }

  readonly isSurprise = computed(() => !!this.surpriseFor());
  readonly visibilityHint = computed(() =>
    this.publishIn()
      ? 'Réservé aux membres de la communauté.'
      : VISIBILITIES.find((v) => v.value === this.visibility())?.hint,
  );
  readonly isPast = computed(() => {
    if (this.isPoll()) return this.slots().some((s) => startsInPast(fromInput(s.start) ?? new Date(0)));
    const start = fromInput(this.start());
    if (!start) return false;
    return this.allDay() ? start < new Date(new Date().setHours(0, 0, 0, 0)) : startsInPast(start);
  });
  readonly valid = computed(() => {
    if (!this.title().trim() || (!this.isSurprise() && !this.location().trim()) || this.isPast()) return false;
    if (this.isPoll()) {
      return this.slots().length >= 2 && this.slots().length <= 5 && this.slots().every((s) => s.end > s.start);
    }
    return !!this.start() && !!this.end() && (this.allDay() ? this.end() >= this.start() : this.end() > this.start());
  });

  constructor() {
    // Moving the start moves the end with it.
    let previousStart = '';
    effect(() => {
      const start = fromInput(this.start());
      const previous = fromInput(previousStart);
      const end = fromInput(this.end());
      if (start && previous && end && !this.allDay()) {
        this.end.set(toLocalInput(new Date(end.getTime() + start.getTime() - previous.getTime())));
      }
      previousStart = this.start();
    });
    // Conflicts with the user's own agenda, for a fixed timed date.
    let timer: ReturnType<typeof setTimeout>;
    effect(() => {
      const start = fromInput(this.start());
      const end = fromInput(this.end());
      clearTimeout(timer);
      if (this.isPoll() || this.allDay() || !start || !end || end <= start) {
        this.conflicts.set([]);
        return;
      }
      timer = setTimeout(async () => {
        this.conflicts.set(await firstValueFrom(this.schedule.checkConflicts(start, end)).catch(() => []));
      }, 300);
    });
  }

  ngOnInit(): void {
    const surprise = this.surpriseFor();
    const outing = this.outing();
    let start = this.at() ?? defaultStart(this.day());
    let end = new Date(start.getTime() + 2 * HOUR);
    if (surprise) {
      const day = parseLocalDate(surprise.date) ?? new Date();
      start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 19);
      end = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23);
      this.title.set(surpriseTitle(surprise.name));
      this.details.set(surpriseDescription(surprise.name));
    } else if (outing) {
      // A plain title: a friend's name copied into the event would outlive their account elsewhere.
      this.title.set('Sortie');
      if (outing[0]) [start, end] = [outing[0].start, outing[0].end];
      if (outing.length >= 2) {
        this.isPoll.set(true);
        this.slots.set(outing.slice(0, 5).map((r) => ({ start: toLocalInput(r.start), end: toLocalInput(r.end) })));
      }
    }
    this.start.set(toLocalInput(start));
    this.end.set(toLocalInput(end));
    if (!this.slots().length) {
      this.slots.set(
        [0, 1].map((offset) => ({
          start: toLocalInput(addDays(start, offset)),
          end: toLocalInput(addDays(end, offset)),
        })),
      );
    }
    this.publishIn.set(this.communityId() ?? null);
    if (!this.communityId()) {
      firstValueFrom(this.communities.mine())
        .then((list) => this.myCommunities.set(list))
        .catch(() => undefined);
    }
  }

  setAllDay(on: boolean): void {
    this.allDay.set(on);
    const start = fromInput(this.start());
    const end = fromInput(this.end());
    if (!start || !end) return;
    this.start.set(on ? toDateInput(start) : toLocalInput(new Date(start.setHours(19))));
    this.end.set(on ? toDateInput(end) : toLocalInput(new Date(start.getTime() + 2 * HOUR)));
  }

  updateSlot(index: number, field: keyof Slot, value: string): void {
    this.slots.update((slots) => slots.map((s, i) => (i === index ? { ...s, [field]: value } : s)));
  }

  addSlot(): void {
    const last = this.slots()[this.slots().length - 1];
    const shift = (v: string) => toLocalInput(addDays(fromInput(v) ?? new Date(), 1));
    this.slots.update((slots) => [...slots, { start: shift(last.start), end: shift(last.end) }]);
  }

  removeSlot(index: number): void {
    this.slots.update((slots) => slots.filter((_, i) => i !== index));
  }

  async findSlot(): Promise<void> {
    const start = fromInput(this.start());
    const end = fromInput(this.end());
    const duration = start && end ? end.getTime() - start.getTime() : 2 * HOUR;
    const modal = await this.modals.create({ component: FreeSlotFinderComponent, componentProps: { duration } });
    await modal.present();
    const range = (await modal.onWillDismiss<FreeRange>()).data;
    if (range) {
      this.start.set(toLocalInput(range.start));
      this.end.set(toLocalInput(new Date(range.start.getTime() + duration)));
    }
  }

  cancel(): void {
    this.modals.dismiss();
  }

  async create(): Promise<void> {
    if (!this.valid()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const created = await firstValueFrom(this.events.createEvent(this.request()));
      this.modals.dismiss(created);
    } catch (error) {
      const existing =
        error instanceof HttpErrorResponse && error.status === 409
          ? (error.error?.eventId as string | undefined)
          : undefined;
      if (this.isSurprise() && existing) {
        await this.offerExisting(existing);
      } else {
        this.error.set(isEventInPast(error) ? EVENT_IN_PAST_MESSAGE : "L'événement n'a pas pu être créé. Réessayez.");
      }
    } finally {
      this.busy.set(false);
    }
  }

  private request(): EventCreateRequest {
    const surprise = this.surpriseFor();
    const base = {
      title: this.title().trim(),
      location: this.location().trim(),
      coordinates: this.coordinates(),
      description: this.details().trim() || undefined,
      visibility: this.publishIn() ? undefined : this.visibility(),
      communityId: this.publishIn() ?? undefined,
      // Required by wely-events, even for a timed event.
      allDay: false,
      kind: surprise ? ('SURPRISE' as const) : undefined,
      honoreeId: surprise?.userId,
    };
    if (this.isPoll()) {
      const slots = this.slots().map((s) => ({ start: fromInput(s.start)!, end: fromInput(s.end)! }));
      return { ...base, startDate: slots[0].start, endDate: slots[0].end, candidateSlots: slots };
    }
    if (this.allDay()) {
      return { ...base, ...allDayWireRange(fromInput(this.start())!, fromInput(this.end())!), allDay: true };
    }
    return { ...base, startDate: fromInput(this.start())!, endDate: fromInput(this.end())! };
  }

  /** Someone was quicker: join their surprise, or look at it. */
  private async offerExisting(eventId: string): Promise<void> {
    const name = this.surpriseFor()?.name ?? 'cette personne';
    const alert = await this.alerts.create({
      header: 'Une surprise se prépare déjà',
      message: `Un ami organise déjà l'anniversaire de ${name}. Rejoins-le, ${name} n'en saura rien.`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: 'Voir la surprise', role: 'open' },
        { text: 'Rejoindre la surprise', role: 'join' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role === 'join') {
      const participants = await firstValueFrom(this.events.getParticipants(eventId)).catch(() => null);
      if (!participants?.participantIds.includes(this.people.myId() ?? '')) {
        await firstValueFrom(this.events.toggleSubscriptionById(eventId)).catch(() => undefined);
      }
    }
    if (role === 'join' || role === 'open') {
      await this.modals.dismiss();
      this.events.refreshEvents();
      this.nav.event(eventId);
    }
  }
}
