import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { SocialService } from '../services/social.service';
/** Adds a friend by their public tag, and shows mine to share. */
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

@Component({
  selector: 'app-add-friend',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IonButton, IonButtons, IonContent, IonHeader, IconComponent, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-button (click)="modals.dismiss()">Fermer</ion-button></ion-buttons>
        <ion-title>Ajouter un ami</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <form class="stack" (ngSubmit)="send()">
        <input
          class="field"
          name="tag"
          placeholder="pseudo#1234"
          aria-label="Tag"
          autocapitalize="off"
          autocomplete="off"
          [(ngModel)]="tag"
        />
        <small class="muted">Le tag est affiché sur le profil de votre ami.</small>
        <button class="btn btn-primary block" type="submit" [disabled]="!tag.includes('#') || busy()">
          Envoyer la demande
        </button>
      </form>
      @if (sent()) {
        <p class="ok"><app-icon name="check_circle.fill" /> Demande envoyée à {{ sent() }}</p>
      }
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
      @if (myTag(); as tag) {
        <p class="section-title">Votre tag</p>
        <div class="card row mine">
          <code class="grow">{{ tag }}</code>
          <button class="btn btn-plain" (click)="share(tag)" aria-label="Partager mon tag">
            <app-icon name="ios_share" />
          </button>
        </div>
      }
    </ion-content>
  `,
  styles: `
    .ok {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--success);
    }
    .section-title {
      margin: 24px 4px 8px;
    }
    .mine {
      padding: 12px 14px;
      code {
        font-size: 16px;
      }
    }
  `,
})
export class AddFriendComponent {
  readonly modals = inject(ModalController);
  private readonly social = inject(SocialService);
  private readonly people = inject(PeopleService);
  tag = '';
  readonly sent = signal('');
  readonly error = signal('');
  readonly busy = signal(false);
  readonly myTag = computed(() => {
    const me = this.people.me();
    return me ? `${me.userName}#${me.hashtag}` : null;
  });

  async send(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const node = await firstValueFrom(this.social.sendFriendRequest(this.tag.trim()));
      this.sent.set(node.userName);
      this.tag = '';
    } catch (error) {
      this.error.set(
        error instanceof HttpErrorResponse && error.status === 404
          ? 'Personne ne porte ce tag.'
          : "La demande n'a pas pu être envoyée.",
      );
    } finally {
      this.busy.set(false);
    }
  }

  async share(tag: string): Promise<void> {
    const text = `Ajoute-moi sur Wely : ${tag}`;
    if (navigator.share) await navigator.share({ text }).catch(() => undefined);
    else await navigator.clipboard?.writeText(text);
  }
}
