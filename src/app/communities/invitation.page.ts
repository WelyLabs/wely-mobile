import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonSpinner, IonTitle, IonToolbar } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import type { Community, CommunityInvitation } from '../models/community.model';
import { communityErrorMessage } from '../models/community.model';
import { CommunityService } from '../services/community.service';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { NavService } from '../ui/nav.service';

/** An invitation to a community, to accept. */
@Component({
  selector: 'app-invitation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, IonBackButton, IonButtons, IonContent, IonHeader, IonSpinner, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/social" /></ion-buttons>
        <ion-title>Invitation</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      @if (joined(); as c) {
        <app-empty [title]="'Bienvenue dans ' + c.name + ' !'" icon="auto_awesome">
          <button class="btn btn-primary" (click)="nav.open('community', c.communityId)">Voir la communauté</button>
        </app-empty>
      } @else if (invitation(); as i) {
        <app-empty
          [title]="i.communityName"
          icon="drafts"
          [message]="
            i.expired
              ? 'Cette invitation a expiré : demandez-en une nouvelle à un administrateur.'
              : (i.inviterName ?? 'Un membre') + ' vous invite à rejoindre cette communauté.'
          "
        >
          @if (!i.expired) {
            <button class="btn btn-primary" [disabled]="busy()" (click)="accept()">Rejoindre</button>
          }
          @if (error()) {
            <p class="error">{{ error() }}</p>
          }
        </app-empty>
      } @else if (error()) {
        <app-empty title="Invitation invalide" icon="mark_email_unread" [message]="error()" />
      } @else {
        <div class="loading"><ion-spinner /></div>
      }
    </ion-content>
  `,
  styles: `
    .loading {
      display: grid;
      place-items: center;
      padding-top: 60px;
    }
  `,
})
export class InvitationPage {
  private readonly communities = inject(CommunityService);
  readonly nav = inject(NavService);
  /** The route's `:token`. */
  readonly token = input.required<string>();
  readonly invitation = signal<CommunityInvitation | null>(null);
  readonly joined = signal<Community | null>(null);
  readonly error = signal('');
  readonly busy = signal(false);

  constructor() {
    effect(() => {
      const token = this.token();
      untracked(async () => {
        try {
          this.invitation.set(await firstValueFrom(this.communities.invitation(token)));
        } catch (error) {
          this.error.set(this.message(error));
        }
      });
    });
  }

  async accept(): Promise<void> {
    this.busy.set(true);
    try {
      this.joined.set(await firstValueFrom(this.communities.accept(this.token())));
    } catch (error) {
      this.error.set(this.message(error));
    } finally {
      this.busy.set(false);
    }
  }

  private message(error: unknown): string {
    const code = error instanceof HttpErrorResponse ? error.error?.code : undefined;
    return communityErrorMessage(code) ?? "Cette invitation n'a pas pu être ouverte.";
  }
}
