import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, ModalController } from '@ionic/angular';
import { firstValueFrom, lastValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import { allDayLocalRange } from '../core/ui/all-day';
import { eventInvitationLink, invitationError } from '../models/event-invitation';
import { ChatService } from '../services/chat.service';
import type { FeedEvent } from '../services/event.service';
import { EventService } from '../services/event.service';
import { AvatarComponent } from '../ui/avatar.component';
import { time } from '../ui/dates';
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

const DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** What the friend reads: « Je t'invite à « Ciné » le samedi 17 octobre à 20:00 sur Wely : <lien> ». */
export function invitationMessage(event: FeedEvent, origin = environment.webUrl): string {
  let when = '';
  if (event.poll?.status !== 'OPEN') {
    when = event.allDay
      ? ` le ${DAY.format(allDayLocalRange(event.startDate, event.endDate).start)}`
      : ` le ${DAY.format(event.startDate)} à ${time(event.startDate)}`;
  }
  return `Je t'invite à « ${event.title} »${when} sur Wely : ${eventInvitationLink(event.id, origin)}`;
}

/**
 * Invites friends one by one: wely-events lets each see the event, private or not, then a direct
 * message carries its link, which the chat shows as an invitation card. An invitation can be
 * taken back.
 */
@Component({
  selector: 'app-event-invite',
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
            <span class="grow">
              <strong>{{ friend.userName }}</strong>
              @if (notes()[friend.userId]; as note) {
                <small class="muted">{{ note }}</small>
              }
            </span>
            @if (invited().has(friend.userId)) {
              <span class="ok"><app-icon name="check" /> Invité</span>
              <button class="btn btn-plain" [disabled]="busy().has(friend.userId)" (click)="withdraw(friend.userId)">
                Retirer
              </button>
            } @else {
              <button class="btn btn-secondary" [disabled]="busy().has(friend.userId)" (click)="invite(friend.userId)">
                Inviter
              </button>
            }
          </div>
        } @empty {
          <p class="muted item">Tous vos amis participent déjà.</p>
        }
      </div>
      <p class="footer muted">
        {{
          event().visibility === 'PRIVATE'
            ? "Chaque ami reçoit l'invitation par message et voit l'événement, même privé."
            : "Chaque ami reçoit l'invitation par message."
        }}
      </p>
    </ion-content>
  `,
  styles: `
    .list {
      overflow: hidden;
    }
    .item {
      margin: 0;
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      .grow {
        display: flex;
        flex-direction: column;
      }
      small {
        font-size: 12px;
      }
    }
    .ok {
      display: inline-flex;
      align-items: center;
      gap: 2px;
      color: var(--success);
      font-size: 12px;
    }
    .btn {
      font-size: 13px;
    }
    .footer {
      margin: 8px 4px;
      font-size: 13px;
    }
  `,
})
export class EventInviteComponent implements OnInit {
  readonly modals = inject(ModalController);
  readonly people = inject(PeopleService);
  private readonly events = inject(EventService);
  private readonly chat = inject(ChatService);
  readonly event = input.required<FeedEvent>();
  readonly participantIds = input<string[]>([]);
  readonly invitedIds = input<string[]>([]);
  readonly invited = signal(new Set<string>());
  readonly notes = signal<Record<string, string>>({});
  readonly busy = signal(new Set<string>());

  readonly candidates = computed(() => {
    const taken = new Set([...this.participantIds(), this.event().organizerId]);
    return this.people.friends().filter((f) => !taken.has(f.userId));
  });

  ngOnInit(): void {
    this.invited.set(new Set(this.invitedIds()));
  }

  async invite(friendId: string): Promise<void> {
    await this.working(friendId, async () => {
      try {
        await firstValueFrom(this.events.inviteFriend(this.event().id, friendId));
      } catch (error) {
        this.note(friendId, invitationError(error));
        return;
      }
      this.invited.update((ids) => new Set(ids).add(friendId));
      // Stored either way: the friend sees the event, only the message may fail.
      try {
        const conversation = await firstValueFrom(this.chat.getConversation(friendId));
        await lastValueFrom(this.chat.sendMessage(conversation.id, invitationMessage(this.event()), friendId));
        this.note(friendId, '');
      } catch {
        this.note(friendId, 'Invitation enregistrée, message non envoyé');
      }
    });
  }

  async withdraw(friendId: string): Promise<void> {
    await this.working(friendId, async () => {
      await firstValueFrom(this.events.withdrawInvitation(this.event().id, friendId)).catch(() => undefined);
      this.invited.update((ids) => {
        const next = new Set(ids);
        next.delete(friendId);
        return next;
      });
      this.note(friendId, '');
    });
  }

  private note(friendId: string, text: string): void {
    this.notes.update((notes) => ({ ...notes, [friendId]: text }));
  }

  private async working(friendId: string, action: () => Promise<void>): Promise<void> {
    this.busy.update((ids) => new Set(ids).add(friendId));
    await action();
    this.busy.update((ids) => {
      const next = new Set(ids);
      next.delete(friendId);
      return next;
    });
  }
}
