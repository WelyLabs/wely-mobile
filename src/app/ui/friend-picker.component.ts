import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonSearchbar,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import { AvatarComponent } from './avatar.component';
import { PeopleService } from './people.service';

/** Picks one friend; dismisses with their id. */
@Component({
  selector: 'app-friend-picker',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IonButton, IonButtons, IonContent, IonHeader, IonSearchbar, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-button (click)="modals.dismiss()">Annuler</ion-button></ion-buttons>
        <ion-title>{{ title() }}</ion-title>
      </ion-toolbar>
      <ion-toolbar>
        <ion-searchbar placeholder="Rechercher" (ionInput)="query.set($any($event.target).value ?? '')" />
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="card list">
        @for (friend of shown(); track friend.userId) {
          <button class="row item" (click)="modals.dismiss(friend.userId)">
            <app-avatar [userId]="friend.userId" />
            <span class="grow">
              <strong>{{ friend.userName }}</strong>
              <small class="muted">{{ friend.userName }}#{{ friend.hashtag }}</small>
            </span>
          </button>
        } @empty {
          <p class="muted item">Aucun ami ne correspond.</p>
        }
      </div>
    </ion-content>
  `,
  styles: `
    .list {
      overflow: hidden;
    }
    .item {
      width: 100%;
      margin: 0;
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
export class FriendPickerComponent {
  readonly modals = inject(ModalController);
  private readonly people = inject(PeopleService);
  readonly title = input('Choisir un ami');
  readonly query = signal('');
  readonly shown = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.people.friends().filter((f) => !q || f.userName.toLowerCase().includes(q));
  });
}
