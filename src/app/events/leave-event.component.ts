import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import type { EventParticipants, FeedEvent, LeaveChoice } from '../services/event.service';
import { EventService } from '../services/event.service';
import { AvatarComponent } from '../ui/avatar.component';
/** The organizer leaves: someone takes over, or the event goes when they were the last. */
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

@Component({
  selector: 'app-leave-event',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IonButton, IonButtons, IonContent, IonHeader, IconComponent, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-button (click)="modals.dismiss()">Annuler</ion-button></ion-buttons>
        <ion-title>Quitter</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (!others().length) {
        <p>Vous êtes le dernier participant : quitter supprimera l'événement.</p>
        <button class="btn btn-danger solid block" [disabled]="busy()" (click)="leave({ deleteIfLast: true })">
          Quitter et supprimer
        </button>
      } @else {
        <p class="section-title">Qui reprend l'organisation ?</p>
        <div class="card list">
          @for (id of others(); track id) {
            <button class="row item" (click)="successor.set(id)" [attr.aria-pressed]="successor() === id">
              <app-avatar [userId]="id" [size]="32" />
              <span class="grow">{{ people.plainName(id) }}</span>
              <app-icon
                [name]="successor() === id ? 'check_circle.fill' : 'radio_button_unchecked'"
                [class.on]="successor() === id"
              />
            </button>
          }
        </div>
        <button
          class="btn btn-danger solid block go"
          [disabled]="!successor() || busy()"
          (click)="leave({ newOrganizerId: successor()! })"
        >
          Passer la main et quitter
        </button>
      }
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
    </ion-content>
  `,
  styles: `
    .list {
      overflow: hidden;
    }
    .item {
      width: 100%;
      padding: 10px 14px;
      border: 0;
      border-bottom: 1px solid var(--border);
      background: none;
      color: var(--ink);
      font: inherit;
    }
    app-icon {
      font-size: 22px;
      color: var(--ink-3);
      &.on {
        color: var(--brand-blue);
      }
    }
    .go {
      margin-top: 16px;
    }
  `,
})
export class LeaveEventComponent {
  readonly modals = inject(ModalController);
  readonly people = inject(PeopleService);
  private readonly events = inject(EventService);
  readonly event = input.required<FeedEvent>();
  readonly participants = input.required<EventParticipants>();
  readonly successor = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly others = computed(() => this.participants().participantIds.filter((id) => id !== this.event().organizerId));

  async leave(choice: LeaveChoice): Promise<void> {
    this.busy.set(true);
    try {
      this.modals.dismiss(await firstValueFrom(this.events.leave(this.event().id, choice)));
    } catch {
      this.error.set("Vous n'avez pas pu quitter l'événement. Réessayez.");
      this.busy.set(false);
    }
  }
}
