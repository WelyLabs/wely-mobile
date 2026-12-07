import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { IonContent, ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import type { BirthdayOccurrence } from '../models/birthday.model';
import { birthdayEmoji, birthdayTone, parseLocalDate } from '../models/birthday.model';
import { CLOSENESS_LABELS } from '../models/friendship.model';
import { EventService } from '../services/event.service';
import { AvatarComponent } from '../ui/avatar.component';
import { IconComponent } from '../ui/icon.component';
/** A birthday, tapped: whose it is, and the surprise to organise or to join. Dismisses with the action. */
@Component({
  selector: 'app-birthday-sheet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, IonContent, IconComponent],
  template: `
    <ion-content class="ion-padding">
      <div class="sheet">
        <div class="face" [class.ring]="tone() === 'intimate' || tone() === 'mine'">
          <app-avatar [userId]="occurrence().userId" [name]="occurrence().name" [size]="76" />
          <span class="emoji">{{ emoji() }}</span>
        </div>
        <h2>{{ occurrence().mine ? 'Ton anniversaire' : 'Anniversaire de ' + occurrence().name }} · {{ day() }}</h2>
        @if (closeness(); as label) {
          <span class="pill">{{ label }}</span>
        }
        <p class="muted">{{ hint() }}</p>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
        <div class="actions">
          @if (!occurrence().mine) {
            @if (occurrence().surprise; as surprise) {
              @if (surprise.joined) {
                <button class="btn btn-primary block" (click)="done('open', surprise.eventId)">
                  <app-icon name="auto_awesome.fill" /> Voir la surprise
                </button>
              } @else {
                <button class="btn btn-primary block" [disabled]="busy()" (click)="join(surprise.eventId)">
                  <app-icon name="person_add.fill" /> Rejoindre la surprise
                </button>
                <button class="btn btn-secondary block" (click)="done('open', surprise.eventId)">
                  <app-icon name="visibility" /> Voir la surprise
                </button>
              }
            } @else if (occurrence().canOrganize) {
              <button class="btn btn-primary block" (click)="done('organize')">
                <app-icon name="redeem.fill" /> Organiser une surprise
              </button>
            }
            <button class="btn btn-secondary block" (click)="done('message')">
              <app-icon name="chat_bubble" /> Écrire à {{ occurrence().name }}
            </button>
          } @else {
            <button class="btn btn-secondary block" (click)="modals.dismiss()">Fermer</button>
          }
        </div>
      </div>
    </ion-content>
  `,
  styles: `
    .sheet {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      padding-top: 20px;
      text-align: center;
    }
    .face {
      position: relative;
      padding: 4px;
      border-radius: 50%;
      &.ring {
        background: var(--brand-gradient);
      }
      .emoji {
        position: absolute;
        right: -4px;
        bottom: -4px;
        font-size: 24px;
      }
    }
    h2 {
      margin: 10px 0 0;
      font-size: 20px;
      font-weight: 700;
    }
    .pill {
      padding: 4px 10px;
      border-radius: 999px;
      background: var(--bg-subtle);
      font-size: 12px;
      font-weight: 500;
    }
    p {
      margin: 0;
      font-size: 15px;
    }
    .actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
      width: 100%;
      margin-top: 10px;
    }
  `,
})
export class BirthdaySheetComponent {
  readonly modals = inject(ModalController);
  private readonly events = inject(EventService);
  readonly occurrence = input.required<BirthdayOccurrence>();
  readonly busy = signal(false);
  readonly error = signal('');

  readonly tone = computed(() => birthdayTone(this.occurrence()));
  readonly emoji = computed(() => birthdayEmoji(this.tone()));
  readonly closeness = computed(() => {
    const level = this.occurrence().closeness;
    return level ? CLOSENESS_LABELS[level] : null;
  });
  readonly day = computed(() => {
    const date = parseLocalDate(this.occurrence().date);
    return date ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' }).format(date) : '';
  });
  readonly hint = computed(() => {
    const o = this.occurrence();
    if (o.mine) return 'Toute la bande Wely te souhaite une magnifique journée.';
    if (o.surprise) return `🤫 Une surprise se prépare. ${o.name} n'en saura rien.`;
    if (o.canOrganize) return "Lance l'anniversaire surprise en un clic : tout est déjà prêt.";
    return 'Un petit mot lui ferait plaisir.';
  });

  done(action: 'organize' | 'open' | 'message', eventId?: string): void {
    this.modals.dismiss({ action, eventId });
  }

  async join(eventId: string): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(this.events.toggleSubscriptionById(eventId));
      this.done('open', eventId);
    } catch {
      this.error.set("Impossible de rejoindre la surprise pour l'instant.");
      this.busy.set(false);
    }
  }
}
