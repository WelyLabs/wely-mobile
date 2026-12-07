import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import type { FreeRange } from '../services/event.service';
import { EventService } from '../services/event.service';
import { AvatarComponent } from '../ui/avatar.component';
import { addDays, dayLabel, startOfDay, timeRange } from '../ui/dates';
import { fromInput, toDateInput } from '../ui/form';
/** Picks friends and a period, then lists when everyone is free; dismisses with the range picked. */
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

@Component({
  selector: 'app-free-slot-finder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IonButton, IonButtons, IonContent, IonHeader, IconComponent, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-button (click)="modals.dismiss()">Fermer</ion-button></ion-buttons>
        <ion-title>Trouver un créneau</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <p class="section-title">Avec qui</p>
      <div class="card list">
        @for (friend of people.friends(); track friend.userId) {
          <button class="row item" (click)="toggle(friend.userId)" [attr.aria-pressed]="selected().has(friend.userId)">
            <app-avatar [userId]="friend.userId" [size]="36" />
            <span class="grow">{{ friend.userName }}</span>
            <app-icon
              [name]="selected().has(friend.userId) ? 'check_circle.fill' : 'radio_button_unchecked'"
              [class.on]="selected().has(friend.userId)"
              aria-hidden="true"
            />
          </button>
        } @empty {
          <p class="muted item">Ajoutez des amis pour comparer vos agendas.</p>
        }
      </div>
      <p class="section-title">Quand</p>
      <div class="row">
        <label class="grow"
          >Du <input class="field" type="date" [value]="from()" (change)="from.set($any($event.target).value)"
        /></label>
        <label class="grow"
          >Au <input class="field" type="date" [value]="to()" (change)="to.set($any($event.target).value)"
        /></label>
      </div>
      <button class="btn btn-primary block search" [disabled]="!selected().size || busy()" (click)="search()">
        Chercher les créneaux libres
      </button>
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
      @if (ranges(); as list) {
        <p class="section-title">Tout le monde est libre</p>
        <div class="card list">
          @for (range of list; track $index) {
            <button class="item" (click)="modals.dismiss(range)">
              <strong>{{ day(range.start) }}</strong>
              <small class="muted">{{ hours(range.start, range.end) }}</small>
            </button>
          } @empty {
            <p class="muted item">Aucun créneau commun sur cette période.</p>
          }
        </div>
      }
    </ion-content>
  `,
  styles: `
    .section-title {
      margin-inline: 4px;
    }
    .list {
      overflow: hidden;
    }
    .item {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      width: 100%;
      margin: 0;
      padding: 10px 14px;
      border: 0;
      border-bottom: 1px solid var(--border);
      background: none;
      color: var(--ink);
      font: inherit;
      text-align: start;
    }
    .row.item {
      flex-direction: row;
      align-items: center;
    }
    app-icon {
      font-size: 22px;
      color: var(--ink-3);
      &.on {
        color: var(--brand-blue);
      }
    }
    label {
      font-size: 13px;
      color: var(--ink-2);
    }
    .search {
      margin-top: 16px;
    }
  `,
})
export class FreeSlotFinderComponent {
  readonly modals = inject(ModalController);
  readonly people = inject(PeopleService);
  private readonly events = inject(EventService);
  /** How long the event lasts, in milliseconds. */
  readonly duration = input(2 * 3_600_000);

  readonly selected = signal(new Set<string>());
  readonly from = signal(toDateInput(startOfDay(new Date())));
  readonly to = signal(toDateInput(addDays(new Date(), 14)));
  readonly ranges = signal<FreeRange[] | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly day = dayLabel;
  readonly hours = timeRange;

  toggle(id: string): void {
    const next = new Set(this.selected());
    if (!next.delete(id)) next.add(id);
    this.selected.set(next);
  }

  async search(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      this.ranges.set(
        await firstValueFrom(
          this.events.findFreeSlots({
            friendIds: [...this.selected()],
            start: fromInput(this.from())!,
            end: fromInput(this.to())!,
            durationMinutes: Math.max(30, Math.round(this.duration() / 60_000)),
          }),
        ),
      );
    } catch {
      this.error.set('La recherche a échoué. Réessayez.');
    } finally {
      this.busy.set(false);
    }
  }
}
