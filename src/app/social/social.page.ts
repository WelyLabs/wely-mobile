import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import {
  AlertController,
  IonContent,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { CommunitiesListComponent } from '../communities/communities-list.component';
import type { FriendSummary } from '../models/friendship.model';
import { CLOSENESS_LABELS } from '../models/friendship.model';
import type { UserWithStatusDTO } from '../models/user.model';
import { SocialService } from '../services/social.service';
import { AvatarComponent } from '../ui/avatar.component';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { NotificationBellComponent } from '../ui/notification-bell.component';
import { PeopleService } from '../ui/people.service';

import { AddFriendComponent } from './add-friend.component';

const incoming = (u: UserWithStatusDTO) =>
  u.relationStatus === 'SENT_BY_THEM' || u.relationStatus === 'PENDING_INCOMING';
const outgoing = (u: UserWithStatusDTO) => u.relationStatus === 'SENT_BY_ME' || u.relationStatus === 'PENDING_OUTGOING';

/** « Proche · propose « Intime » », or the closeness alone. */
export function closenessLine(friend: Pick<FriendSummary, 'closeness' | 'proposal' | 'proposedByFriend'>): string {
  const level = CLOSENESS_LABELS[friend.closeness];
  if (!friend.proposal) return level;
  const proposal = CLOSENESS_LABELS[friend.proposal];
  return friend.proposedByFriend ? `${level} · propose « ${proposal} »` : `${level} · vous proposez « ${proposal} »`;
}

/** Friends and communities. */
@Component({
  selector: 'app-social',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'social.page.html',
  styles: `
    .search-row {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 16px 0 8px;
      ion-searchbar {
        flex: 1;
      }
    }
    .sections {
      margin: 8px 16px 16px;
      width: auto;
    }
  `,
  imports: [
    AvatarComponent,
    CommunitiesListComponent,
    IonContent,
    IconComponent,
    IonRefresher,
    IonRefresherContent,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    NotificationBellComponent,
  ],
})
export class SocialPage {
  private readonly social = inject(SocialService);
  private readonly modals = inject(ModalController);
  private readonly alerts = inject(AlertController);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);
  private readonly communities = viewChild(CommunitiesListComponent);

  readonly section = signal<'friends' | 'communities'>('friends');
  readonly query = signal('');
  readonly friendships = signal<FriendSummary[]>([]);
  readonly users = signal<UserWithStatusDTO[]>([]);
  readonly loaded = signal(false);
  readonly busy = signal(new Set<string>());

  readonly incoming = computed(() => this.users().filter(incoming));
  readonly outgoing = computed(() => this.users().filter(outgoing));
  readonly results = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.users().filter((u) => `${u.userName}#${u.hashtag ?? ''}`.toLowerCase().includes(q));
  });
  readonly line = closenessLine;
  readonly isIncoming = incoming;
  readonly isOutgoing = outgoing;

  constructor() {
    this.load();
  }

  async load(refresher?: { target: { complete(): void } }): Promise<void> {
    try {
      const [friendships, users] = await Promise.all([
        firstValueFrom(this.social.listFriendships()),
        firstValueFrom(this.social.searchUsers()),
      ]);
      this.friendships.set(friendships.sort((a, b) => a.userName.localeCompare(b.userName)));
      this.users.set(users);
      this.people.load().catch(() => undefined);
    } catch {
      if (!this.loaded()) await this.say('Vos amis n’ont pas pu être chargés.');
    }
    this.loaded.set(true);
    refresher?.target.complete();
  }

  refresh(refresher: { target: { complete(): void } }): void {
    if (this.section() === 'friends') this.load(refresher);
    else
      this.communities()
        ?.load()
        .then(() => refresher.target.complete());
  }

  accept(user: UserWithStatusDTO): Promise<void> {
    return this.act(user.userId, () => firstValueFrom(this.social.acceptFriend(user.userId)));
  }

  reject(user: UserWithStatusDTO): Promise<void> {
    return this.act(user.userId, () => firstValueFrom(this.social.rejectFriend(user.userId)));
  }

  cancel(user: UserWithStatusDTO): Promise<void> {
    return this.act(user.userId, () => firstValueFrom(this.social.removeFriend(user.userId)));
  }

  add(user: UserWithStatusDTO): Promise<void> {
    return this.act(user.userId, () =>
      firstValueFrom(this.social.sendFriendRequest(`${user.userName}#${user.hashtag}`)),
    );
  }

  async addByTag(): Promise<void> {
    const modal = await this.modals.create({
      component: AddFriendComponent,
      breakpoints: [0, 0.6],
      initialBreakpoint: 0.6,
    });
    await modal.present();
    await modal.onWillDismiss();
    await this.load();
  }

  private async act(userId: string, call: () => Promise<unknown>): Promise<void> {
    this.busy.update((ids) => new Set(ids).add(userId));
    try {
      await call();
      await this.load();
    } catch {
      await this.say("Ça n'a pas marché, réessayez.");
    } finally {
      this.busy.update((ids) => {
        const next = new Set(ids);
        next.delete(userId);
        return next;
      });
    }
  }

  private async say(message: string): Promise<void> {
    const alert = await this.alerts.create({ header: 'Oups', message, buttons: ['OK'] });
    await alert.present();
  }
}
