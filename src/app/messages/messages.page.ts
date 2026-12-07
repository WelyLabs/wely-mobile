import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IonContent, IonRefresher, IonRefresherContent, IonSpinner, ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import type { ConversationSummary, Message } from '../models/chat.model';
import { ConversationType, MessageType } from '../models/chat.model';
import { ChatService } from '../services/chat.service';
import { AvatarComponent } from '../ui/avatar.component';
import { relativeShort } from '../ui/dates';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { FriendPickerComponent } from '../ui/friend-picker.component';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { NotificationBellComponent } from '../ui/notification-bell.component';
import { PeopleService } from '../ui/people.service';

/** « 📷 Photo », or the text. */
export function messagePreview(message: Pick<Message, 'content' | 'photo'>): string {
  if (message.photo) return message.content ? `📷 ${message.content}` : '📷 Photo';
  return message.content;
}

/** Every conversation, most recent first; a new message moves its conversation up live. */
@Component({
  selector: 'app-messages',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AvatarComponent,
    EmptyStateComponent,
    IonContent,
    IconComponent,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    NotificationBellComponent,
  ],
  template: `
    <ion-content>
      <div class="page-head">
        <h1>Messages</h1>
        <app-notification-bell />
        <button class="round-action" (click)="newMessage()" aria-label="Nouveau message">
          <app-icon name="add" />
        </button>
      </div>
      <ion-refresher slot="fixed" (ionRefresh)="load($any($event))"><ion-refresher-content /></ion-refresher>

      @if (conversations(); as list) {
        @if (list.length) {
          <div class="card list">
            @for (c of list; track c.id) {
              <button class="row item" (click)="nav.chat('conversation', c.id)">
                @if (c.type === direct && other(c); as id) {
                  <app-avatar [userId]="id" [size]="48" />
                } @else {
                  <span class="group">{{ title(c).charAt(0).toUpperCase() }}</span>
                }
                <span class="grow">
                  <span class="row top">
                    <strong class="grow ellipsis">{{ title(c) }}</strong>
                    <small class="muted">{{ when(c) }}</small>
                  </span>
                  <span class="preview muted">{{ preview(c) }}</span>
                </span>
              </button>
            }
          </div>
        } @else if (failed()) {
          <app-empty title="Messagerie indisponible" icon="forum" message="Réessayez dans un instant." />
        } @else {
          <app-empty
            title="Aucune conversation"
            icon="forum"
            message="Écrivez à un ami depuis son profil, ou discutez dans le fil d'un événement."
          />
        }
      } @else {
        <div class="loading"><ion-spinner /></div>
      }
    </ion-content>
  `,
  styles: `
    .list {
      margin: 8px 16px 16px;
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
      > .grow {
        display: flex;
        flex-direction: column;
        gap: 3px;
      }
    }
    .top {
      gap: 8px;
    }
    small {
      font-size: 12px;
    }
    .preview {
      font-size: 15px;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .group {
      display: grid;
      place-items: center;
      flex: none;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: var(--accent-gradient);
      color: #fff;
      font-size: 20px;
      font-weight: 600;
    }
    .loading {
      display: grid;
      place-items: center;
      padding-top: 40px;
    }
  `,
})
export class MessagesPage {
  private readonly chat = inject(ChatService);
  private readonly modals = inject(ModalController);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);
  readonly direct = ConversationType.DIRECT;
  readonly conversations = signal<ConversationSummary[] | null>(null);
  readonly failed = signal(false);

  constructor() {
    this.chat.messages$.pipe(takeUntilDestroyed()).subscribe((message) => this.receive(message));
  }

  ionViewWillEnter(): void {
    this.load();
  }

  async load(refresher?: { target: { complete(): void } }): Promise<void> {
    try {
      const list = await firstValueFrom(this.chat.getAllConversations());
      this.conversations.set(list.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')));
      this.failed.set(false);
    } catch {
      this.failed.set(true);
      this.conversations.update((list) => list ?? []);
    }
    refresher?.target.complete();
  }

  other(c: ConversationSummary): string | undefined {
    return c.participantIds?.find((id) => id !== this.people.myId());
  }

  title(c: ConversationSummary): string {
    const others = (c.participantIds ?? []).filter((id) => id !== this.people.myId());
    if (c.type === ConversationType.DIRECT && others[0]) return this.people.plainName(others[0]);
    return c.title || others.map((id) => this.people.name(id)).join(', ');
  }

  preview(c: ConversationSummary): string {
    const message = c.lastMessage;
    if (!message) return 'Aucun message';
    if (message.type === MessageType.SYSTEM) return message.content;
    const author =
      message.senderId === this.people.myId()
        ? 'Vous : '
        : c.type === ConversationType.DIRECT
          ? ''
          : `${this.people.name(message.senderId)} : `;
    return author + messagePreview(message);
  }

  when(c: ConversationSummary): string {
    return c.updatedAt ? relativeShort(new Date(c.updatedAt)) : '';
  }

  async newMessage(): Promise<void> {
    const modal = await this.modals.create({
      component: FriendPickerComponent,
      componentProps: { title: 'Nouveau message' },
    });
    await modal.present();
    const friend = (await modal.onWillDismiss<string>()).data;
    if (friend) this.nav.chat('friend', friend);
  }

  private receive(message: Message): void {
    const list = this.conversations();
    const index = list?.findIndex((c) => c.id === message.conversationId) ?? -1;
    if (!list || index < 0) {
      this.load();
      return;
    }
    const moved = { ...list[index], updatedAt: message.timestamp, lastMessage: message };
    this.conversations.set([moved, ...list.filter((_, i) => i !== index)]);
  }
}
