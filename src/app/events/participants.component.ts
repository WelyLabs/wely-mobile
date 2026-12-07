import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, ModalController } from '@ionic/angular';

import type { EventParticipants } from '../services/event.service';
import { AvatarComponent } from '../ui/avatar.component';
/** Who comes; a tap dismisses with the person to open. */
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

@Component({
  selector: 'app-participants',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IonButton, IonButtons, IonContent, IonHeader, IconComponent, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Participants</ion-title>
        <ion-buttons slot="end"><ion-button (click)="modals.dismiss()">OK</ion-button></ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (!participants().participantIds.length) {
        <p class="muted">Rejoignez l'événement pour voir qui vient.</p>
        @if (participants().friendsGoingIds.length) {
          <p class="section-title">Vos amis</p>
        }
      }
      <div class="card list">
        @for (id of shown(); track id) {
          <button class="row item" (click)="modals.dismiss(id)">
            <app-avatar [userId]="id" />
            <span class="grow">
              <strong>{{ people.plainName(id) }}</strong>
              <small class="muted">{{ id === organizerId() ? 'Organisateur' : people.handle(id) }}</small>
            </span>
            <app-icon name="chevron_right" class="faint" />
          </button>
        }
      </div>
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
      width: 100%;
      padding: 10px 14px;
      border: 0;
      border-bottom: 1px solid var(--border);
      background: none;
      color: var(--ink);
      font: inherit;
      text-align: start;
      .grow {
        display: flex;
        flex-direction: column;
      }
      small {
        font-size: 12px;
      }
    }
  `,
})
export class ParticipantsComponent {
  readonly modals = inject(ModalController);
  readonly people = inject(PeopleService);
  readonly participants = input.required<EventParticipants>();
  readonly organizerId = input('');
  readonly shown = (): string[] =>
    this.participants().participantIds.length
      ? this.participants().participantIds
      : this.participants().friendsGoingIds;
}
