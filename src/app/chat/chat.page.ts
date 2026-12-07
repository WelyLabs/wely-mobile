import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom, of, switchMap } from 'rxjs';

import { downscalePhoto } from '../core/ui/photo-resize';
import type { Conversation, Message, Presence } from '../models/chat.model';
import {
  CHAT_ACCOUNT_DELETED_CODE,
  CONVERSATION_READ_ONLY_CODE,
  ConversationType,
  MessageType,
} from '../models/chat.model';
import { eventInvitationIn } from '../models/event-invitation';
import { CallService } from '../services/call.service';
import { ChatPhotoService } from '../services/chat-photo.service';
import type { PendingMessage } from '../services/chat.service';
import { ChatService, chatErrorCode } from '../services/chat.service';
import { AvatarComponent } from '../ui/avatar.component';
import { dayLabel, relativeShort, sameDay, time } from '../ui/dates';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { coverUrl } from '../ui/event-cover.component';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { PeopleService } from '../ui/people.service';

import { PhotoViewerComponent } from './photo-viewer.component';

type Shown = Message & { pending?: boolean; failed?: boolean };

/** Refusals that retrying will not fix, said once. */
const REFUSALS: Record<string, string> = {
  [CONVERSATION_READ_ONLY_CODE]: 'Cette conversation ne peut plus recevoir de messages.',
  [CHAT_ACCOUNT_DELETED_CODE]: 'Ce compte a été supprimé.',
  'CHT-BUS-013': "Une conversation privée n'est ouverte qu'entre amis.",
};

/** The invitation's sentence, without its link. */
export function invitationIntro(content: string): string {
  return content.replace(/\s*:?\s*https?:\/\/\S+/, '').trim();
}

/** One conversation: its messages, live, and the composer. Opened by id, with a friend, or an event's group. */
@Component({
  selector: 'app-chat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'chat.page.html',
  styleUrls: ['chat.page.scss'],
  imports: [
    AvatarComponent,
    EmptyStateComponent,
    FormsModule,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonFooter,
    IonHeader,
    IconComponent,
    IonSpinner,
    IonTextarea,
    IonTitle,
    IonToolbar,
  ],
})
export class ChatPage {
  private readonly chat = inject(ChatService);
  private readonly photos = inject(ChatPhotoService);
  private readonly modals = inject(ModalController);
  private readonly alerts = inject(AlertController);
  readonly calls = inject(CallService);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);
  private readonly content = viewChild(IonContent);

  readonly kind = input.required<'conversation' | 'friend' | 'event'>();
  readonly id = input.required<string>();

  readonly conversation = signal<Conversation | null>(null);
  readonly messages = signal<Shown[]>([]);
  readonly oldestBucket = signal(0);
  readonly presence = signal<Presence | null>(null);
  readonly loadError = signal('');
  readonly sendingPhoto = signal(false);
  draft = '';

  readonly myId = this.people.myId;
  readonly otherId = computed(() => {
    const c = this.conversation();
    return c?.type === ConversationType.DIRECT ? c.participantIds.find((id) => id !== this.myId()) : undefined;
  });
  readonly title = computed(() => {
    const c = this.conversation();
    const other = this.otherId();
    if (other) return this.people.plainName(other);
    return c?.title || 'Groupe';
  });
  readonly subtitle = computed(() => {
    if (this.conversation()?.type === ConversationType.EVENT) return 'Fil du groupe';
    const p = this.presence();
    if (!p) return '';
    return p.online ? 'En ligne' : p.lastSeenAt ? `Vu ${relativeShort(new Date(p.lastSeenAt)).toLowerCase()}` : '';
  });
  /** A call going on in this conversation that I am not in. */
  readonly liveCall = toSignal(
    toObservable(this.conversation).pipe(switchMap((c) => (c ? this.calls.liveCall(c.id) : of(null)))),
    { initialValue: null },
  );
  readonly rows = computed(() =>
    this.messages().map((message, i, all) => ({
      message,
      key: message.id ?? `local-${i}`,
      mine: message.senderId === this.myId(),
      day:
        i === 0 || !sameDay(new Date(all[i - 1].timestamp), new Date(message.timestamp))
          ? dayLabel(new Date(message.timestamp))
          : null,
      showAuthor:
        this.conversation()?.type !== ConversationType.DIRECT &&
        message.senderId !== this.myId() &&
        (i === 0 || all[i - 1].senderId !== message.senderId),
      invitation: eventInvitationIn(message.content),
      system: message.type === MessageType.SYSTEM,
    })),
  );
  readonly time = (m: Message): string => time(new Date(m.timestamp));
  readonly intro = invitationIntro;
  readonly photoUrl = coverUrl;

  constructor() {
    this.chat.initializeStream();
    this.people.ensureLoaded();
    this.chat.messages$.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((message) => {
      if (message.conversationId === this.conversation()?.id) this.upsert(message);
    });
    effect(() => {
      const kind = this.kind();
      const id = this.id();
      untracked(() => this.load(kind, id));
    });
  }

  async load(kind: string, id: string): Promise<void> {
    try {
      const request =
        kind === 'friend'
          ? this.chat.getConversation(id)
          : kind === 'event'
            ? this.chat.getEventConversation(id)
            : this.chat.getConversationById(id);
      const conversation = await firstValueFrom(request);
      this.conversation.set(conversation);
      this.messages.set([...conversation.messages].sort((a, b) => a.timestamp.localeCompare(b.timestamp)));
      this.oldestBucket.set(conversation.bucketIndex ?? 0);
      this.loadError.set('');
      this.scrollDown(0);
      const other = this.otherId();
      if (other) this.presence.set(await firstValueFrom(this.chat.getPresence(other)).catch(() => null));
    } catch (error) {
      this.loadError.set(
        error instanceof HttpErrorResponse && error.status === 403
          ? 'Le fil du groupe est réservé aux participants.'
          : "La conversation n'a pas pu être chargée.",
      );
    }
  }

  async loadOlder(): Promise<void> {
    const c = this.conversation();
    if (!c || this.oldestBucket() <= 0) return;
    const bucket = await firstValueFrom(this.chat.getMessages(c.id, this.oldestBucket() - 1)).catch(() => null);
    if (!bucket) return;
    this.oldestBucket.set(bucket.bucketIndex);
    const known = new Set(this.messages().map((m) => m.id));
    this.messages.update((list) =>
      [...bucket.messages.filter((m) => !known.has(m.id)), ...list].sort((a, b) =>
        a.timestamp.localeCompare(b.timestamp),
      ),
    );
  }

  send(): void {
    const content = this.draft.trim();
    if (!content) return;
    this.draft = '';
    this.deliver(content);
  }

  retry(message: Shown): void {
    this.messages.update((list) => list.filter((m) => m !== message));
    this.deliver(message.content);
  }

  async pickPhoto(): Promise<void> {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      const c = this.conversation();
      if (!file || !c) return;
      this.sendingPhoto.set(true);
      try {
        const caption = this.draft.trim();
        this.draft = '';
        this.upsert(await firstValueFrom(this.photos.send(c.id, await downscalePhoto(file, 2048), caption)));
      } catch {
        await this.say("La photo n'a pas pu être envoyée.");
      } finally {
        this.sendingPhoto.set(false);
      }
    };
    input.click();
  }

  async viewPhoto(url: string): Promise<void> {
    const modal = await this.modals.create({ component: PhotoViewerComponent, componentProps: { url } });
    await modal.present();
  }

  startCall(media: 'AUDIO' | 'VIDEO'): void {
    const c = this.conversation();
    if (c) this.calls.start(c.id, media);
  }

  private deliver(content: string): void {
    const c = this.conversation();
    if (!c) return;
    const receiver = this.otherId() ?? '';
    let local: PendingMessage | null = null;
    this.chat.sendMessage(c.id, content, receiver).subscribe({
      next: (message) => {
        if (!local) {
          local = message;
          this.messages.update((list) => [...list, message]);
          this.scrollDown();
        } else {
          const previous = local;
          local = message;
          this.messages.update((list) => list.map((m) => (m === previous ? message : m)));
        }
      },
      error: (error: unknown) => {
        const refusal = REFUSALS[chatErrorCode(error) ?? ''];
        if (refusal) this.say(refusal);
      },
    });
  }

  /** A pushed message: an update replaces it, my own echo replaces its local copy, anything else is appended. */
  private upsert(message: Message): void {
    const list = this.messages();
    const byId = message.id ? list.findIndex((m) => m.id === message.id) : -1;
    const echo =
      message.senderId === this.myId() && !message.photo
        ? list.findIndex(
            (m) => (m as Shown).pending !== undefined && !(m as Shown).failed && m.content === message.content,
          )
        : -1;
    const index = byId >= 0 ? byId : echo;
    if (index >= 0) {
      this.messages.set(list.map((m, i) => (i === index ? { ...message, id: message.id ?? m.id } : m)));
    } else {
      this.messages.set([...list, message].sort((a, b) => a.timestamp.localeCompare(b.timestamp)));
      this.scrollDown();
    }
  }

  private scrollDown(duration = 200): void {
    setTimeout(() => this.content()?.scrollToBottom(duration));
  }

  private async say(message: string): Promise<void> {
    const alert = await this.alerts.create({ header: 'Oups', message, buttons: ['OK'] });
    await alert.present();
  }
}
