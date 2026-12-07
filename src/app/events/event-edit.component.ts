import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { allDayLocalRange, allDayWireRange } from '../core/ui/all-day';
import { EVENT_IN_PAST_MESSAGE, startsInPast } from '../core/ui/past-date';
import { eventEditError } from '../models/event-invitation';
import type { Coordinates } from '../models/place.model';
import type { FeedEvent, Visibility } from '../services/event.service';
import { EventService } from '../services/event.service';
import { ScheduleService } from '../services/schedule.service';
import { addDays } from '../ui/dates';
import { fromInput, toDateInput, toLocalInput } from '../ui/form';

import { LocationFieldComponent } from './location-field.component';

/**
 * The organizer rewrites the event: what, where, who sees it, and — once the date is fixed —
 * when. Details go through `PUT /events/{id}`, a new time through `/schedule`, which tells the
 * group. Dismisses with the updated event.
 */
@Component({
  selector: 'app-event-edit',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToolbar,
    LocationFieldComponent,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-button (click)="modals.dismiss()">Annuler</ion-button></ion-buttons>
        <ion-title>Modifier</ion-title>
        <ion-buttons slot="end">
          <ion-button strong [disabled]="!valid() || busy()" (click)="save()">Enregistrer</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="stack">
        <input class="field title" aria-label="Titre" [ngModel]="title()" (ngModelChange)="title.set($event)" />

        <p class="section-label">Quand</p>
        <section class="card group">
          @if (event().poll?.status === 'OPEN') {
            <p class="muted">La date se décide par le sondage : fixez un créneau depuis l'événement.</p>
          } @else if (event().allDay) {
            <label
              >Du <input class="field" type="date" [value]="start()" (change)="start.set($any($event.target).value)"
            /></label>
            <label
              >Au
              <input
                class="field"
                type="date"
                [min]="start()"
                [value]="end()"
                (change)="end.set($any($event.target).value)"
            /></label>
          } @else {
            <label
              >Début
              <input
                class="field"
                type="datetime-local"
                [value]="start()"
                (change)="start.set($any($event.target).value)"
            /></label>
            <label
              >Fin
              <input
                class="field"
                type="datetime-local"
                [min]="start()"
                [value]="end()"
                (change)="end.set($any($event.target).value)"
            /></label>
          }
        </section>
        @if (movesIntoPast()) {
          <p class="footer error">{{ pastMessage }}</p>
        } @else if (conflicts().length) {
          <p class="footer warn">⚠️ Chevauche {{ conflicts().join(', ') }}</p>
        } @else if (datesChanged()) {
          <p class="footer">Les participants seront prévenus dans le fil du groupe.</p>
        }

        <p class="section-label">Où</p>
        <app-location-field [(label)]="locationModel" [(coordinates)]="coordinatesModel" />
        @if (event().kind !== 'SURPRISE' && !location().trim()) {
          <p class="footer">Le lieu est obligatoire.</p>
        }

        <p class="section-label">Description</p>
        <textarea
          class="field"
          aria-label="Description"
          placeholder="Ce qui est prévu, quoi apporter…"
          [ngModel]="details()"
          (ngModelChange)="details.set($event)"
        ></textarea>

        @if (!event().communityId) {
          <p class="section-label">Qui le voit</p>
          <ion-segment [value]="visibility()" (ionChange)="visibility.set($any($event.detail.value))">
            <ion-segment-button value="FRIENDS">Mes amis</ion-segment-button>
            <ion-segment-button value="PUBLIC">Tout le monde</ion-segment-button>
            <ion-segment-button value="PRIVATE">Sur invitation</ion-segment-button>
          </ion-segment>
        }
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </div>
    </ion-content>
  `,
  styleUrls: ['event-form.component.scss'],
})
export class EventEditComponent implements OnInit {
  readonly modals = inject(ModalController);
  private readonly events = inject(EventService);
  private readonly schedule = inject(ScheduleService);
  readonly event = input.required<FeedEvent>();
  readonly pastMessage = EVENT_IN_PAST_MESSAGE;

  readonly title = signal('');
  readonly location = signal('');
  readonly coordinates = signal<Coordinates | null>(null);
  readonly details = signal('');
  readonly visibility = signal<Visibility>('FRIENDS');
  readonly start = signal('');
  readonly end = signal('');
  readonly conflicts = signal<string[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');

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

  /** What the dates send: whole UTC days for an all-day event. */
  private readonly range = computed(() => {
    const start = fromInput(this.start());
    const end = fromInput(this.end());
    if (!start || !end) return null;
    if (!this.event().allDay) return { start, end };
    const wire = allDayWireRange(start, end);
    return { start: wire.startDate, end: wire.endDate };
  });
  readonly datesChanged = computed(() => {
    const range = this.range();
    return (
      !!range &&
      this.event().poll?.status !== 'OPEN' &&
      (range.start.getTime() !== this.event().startDate.getTime() ||
        range.end.getTime() !== this.event().endDate.getTime())
    );
  });
  readonly movesIntoPast = computed(() => {
    const start = fromInput(this.start());
    if (!this.datesChanged() || !start) return false;
    return this.event().allDay ? start < new Date(new Date().setHours(0, 0, 0, 0)) : startsInPast(start);
  });
  readonly valid = computed(() => {
    const range = this.range();
    return (
      !!this.title().trim() &&
      (this.event().kind === 'SURPRISE' || !!this.location().trim()) &&
      !!range &&
      range.end > range.start &&
      !this.movesIntoPast()
    );
  });

  constructor() {
    let timer: ReturnType<typeof setTimeout>;
    effect(() => {
      const range = this.range();
      clearTimeout(timer);
      if (!this.datesChanged() || this.event().allDay || !range) {
        this.conflicts.set([]);
        return;
      }
      timer = setTimeout(async () => {
        const found = await firstValueFrom(this.schedule.checkConflicts(range.start, range.end, this.event().id)).catch(
          () => [],
        );
        this.conflicts.set(found.map((e) => e.title));
      }, 300);
    });
  }

  ngOnInit(): void {
    const event = this.event();
    this.title.set(event.title);
    this.location.set(event.location);
    this.coordinates.set(event.coordinates ?? null);
    this.details.set(event.description ?? '');
    this.visibility.set(event.visibility && event.visibility !== 'COMMUNITY' ? event.visibility : 'FRIENDS');
    if (event.allDay) {
      // Edited by its days: the first, and the last one included.
      const { start, end } = allDayLocalRange(event.startDate, event.endDate);
      this.start.set(toDateInput(start));
      this.end.set(toDateInput(addDays(end, -1)));
    } else {
      this.start.set(toLocalInput(event.startDate));
      this.end.set(toLocalInput(event.endDate));
    }
  }

  async save(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    const event = this.event();
    try {
      let updated = await firstValueFrom(
        this.events.updateEvent(event.id, {
          title: this.title().trim(),
          location: this.location().trim(),
          coordinates: this.coordinates(),
          description: this.details().trim() || null,
          visibility: event.communityId ? undefined : this.visibility(),
        }),
      );
      const range = this.range();
      if (this.datesChanged() && range) {
        updated = await firstValueFrom(this.schedule.reschedule(event.id, range.start, range.end));
      }
      this.modals.dismiss(updated);
    } catch (error) {
      this.error.set(eventEditError(error));
      this.busy.set(false);
    }
  }
}
