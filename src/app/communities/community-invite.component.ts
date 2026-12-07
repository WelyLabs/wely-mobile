import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { communityErrorMessage } from '../models/community.model';
import { CommunityService } from '../services/community.service';
import { AvatarComponent } from '../ui/avatar.component';
/** Invites friends who are not members yet; each gets a link valid three days. */
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

@Component({
  selector: 'app-community-invite',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IonButton, IonButtons, IonContent, IonHeader, IconComponent, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title>Inviter des amis</ion-title>
        <ion-buttons slot="end"><ion-button (click)="modals.dismiss()">OK</ion-button></ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="card list">
        @for (friend of candidates(); track friend.userId) {
          <div class="row item">
            <app-avatar [userId]="friend.userId" />
            <span class="grow">{{ friend.userName }}</span>
            @if (invited().has(friend.userId)) {
              <span class="ok"><app-icon name="check" /> Invité</span>
            } @else {
              <button class="btn btn-secondary small" [disabled]="busy()" (click)="invite(friend.userId)">
                Inviter
              </button>
            }
          </div>
        } @empty {
          <p class="muted item">Tous vos amis sont déjà membres.</p>
        }
      </div>
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
    </ion-content>
  `,
  styles: `
    .list {
      margin: 0;
    }
    .ok {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      color: var(--success);
      font-size: 12px;
    }
  `,
})
export class CommunityInviteComponent {
  readonly modals = inject(ModalController);
  private readonly people = inject(PeopleService);
  private readonly communities = inject(CommunityService);
  readonly communityId = input.required<string>();
  readonly members = input<string[]>([]);
  readonly invited = signal(new Set<string>());
  readonly busy = signal(false);
  readonly error = signal('');
  readonly candidates = computed(() => this.people.friends().filter((f) => !this.members().includes(f.userId)));

  async invite(friendId: string): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.communities.invite(this.communityId(), friendId));
      this.invited.update((ids) => new Set(ids).add(friendId));
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.code : undefined;
      this.error.set(communityErrorMessage(code) ?? "L'invitation n'a pas pu être envoyée.");
    } finally {
      this.busy.set(false);
    }
  }
}
