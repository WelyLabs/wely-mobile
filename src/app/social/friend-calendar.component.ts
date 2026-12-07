import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import type { FriendCalendarEntry } from '../services/event.service';
import { EventService } from '../services/event.service';
import { addDays, dayLabel, timeRange } from '../ui/dates';
import { EmptyStateComponent } from '../ui/empty-state.component';

/** A friend's next four weeks, as much as the friendship discloses. */
@Component({
  selector: 'app-friend-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, IonButton, IonButtons, IonContent, IonHeader, IonSpinner, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Agenda de {{ name() }}</ion-title>
        <ion-buttons slot="end"><ion-button (click)="modals.dismiss()">OK</ion-button></ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (entries(); as list) {
        @if (list.length) {
          <div class="card list">
            @for (entry of list; track $index) {
              <div class="item">
                <span class="grow">
                  <strong [class.muted]="!entry.title">{{ entry.title ?? 'Occupé' }}</strong>
                  <small class="muted">{{ day(entry.start) }} · {{ hours(entry.start, entry.end) }}</small>
                  @if (entry.location) {
                    <small class="muted">{{ entry.location }}</small>
                  }
                </span>
              </div>
            }
          </div>
        } @else {
          <app-empty
            title="Agenda libre"
            icon="calendar_today"
            message="Rien de prévu dans les 4 prochaines semaines."
          />
        }
      } @else if (failed()) {
        <app-empty title="Agenda indisponible" icon="calendar_today" message="Réessayez dans un instant." />
      } @else {
        <div class="loading"><ion-spinner /></div>
      }
    </ion-content>
  `,
  styles: `
    .list {
      margin: 0;
    }
    .loading {
      display: grid;
      place-items: center;
      padding-top: 40px;
    }
  `,
})
export class FriendCalendarComponent {
  readonly modals = inject(ModalController);
  private readonly events = inject(EventService);
  readonly userId = input.required<string>();
  readonly name = input('');
  readonly entries = signal<FriendCalendarEntry[] | null>(null);
  readonly failed = signal(false);
  readonly day = dayLabel;
  readonly hours = timeRange;

  constructor() {
    effect(() => {
      const id = this.userId();
      untracked(async () => {
        try {
          const now = new Date();
          const list = await firstValueFrom(this.events.getFriendCalendar(id, now, addDays(now, 28)));
          this.entries.set(list.sort((a, b) => a.start.getTime() - b.start.getTime()));
        } catch {
          this.failed.set(true);
        }
      });
    });
  }
}
