import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, input, signal, untracked } from '@angular/core';
import {
  ActionSheetController,
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { downscalePhoto } from '../core/ui/photo-resize';
import { EventFormComponent } from '../events/event-form.component';
import type { Community, CommunityInvitation, CommunityMember } from '../models/community.model';
import { communityErrorMessage } from '../models/community.model';
import { CommunityService } from '../services/community.service';
import type { FeedEvent } from '../services/event.service';
import { EventService } from '../services/event.service';
import { AvatarStackComponent } from '../ui/avatar-stack.component';
import { AvatarComponent } from '../ui/avatar.component';
import { eventWhen, relativeShort } from '../ui/dates';
import { EmptyStateComponent } from '../ui/empty-state.component';
/** A community: what it is, its events, its members; joining, leaving, inviting, running it. */
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { PeopleService } from '../ui/people.service';

import { CommunityBadgeComponent } from './community-badge.component';
import { CommunityFormComponent } from './community-form.component';
import { CommunityInviteComponent } from './community-invite.component';

@Component({
  selector: 'app-community',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'community.page.html',
  styleUrls: ['community.page.scss'],
  imports: [
    AvatarComponent,
    AvatarStackComponent,
    CommunityBadgeComponent,
    EmptyStateComponent,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IconComponent,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
})
export class CommunityPage {
  private readonly communities = inject(CommunityService);
  private readonly events = inject(EventService);
  private readonly modals = inject(ModalController);
  private readonly alerts = inject(AlertController);
  private readonly sheets = inject(ActionSheetController);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);

  /** The route's `:id`. */
  readonly id = input.required<string>();
  readonly community = signal<Community | null>(null);
  readonly list = signal<FeedEvent[]>([]);
  readonly members = signal<CommunityMember[]>([]);
  readonly invitations = signal<CommunityInvitation[]>([]);
  readonly loadError = signal(false);
  readonly busy = signal(false);

  readonly when = (e: FeedEvent): string =>
    e.poll?.status === 'OPEN' ? 'Date en sondage' : eventWhen(e.startDate, e.endDate, e.allDay);
  readonly expires = (i: CommunityInvitation): string =>
    i.expired ? 'expirée' : `expire ${relativeShort(new Date(i.expiresAt))}`;
  readonly friendsLine = (c: Community): string =>
    `${c.friendMembers
      .slice(0, 2)
      .map((f) => f.userName)
      .join(', ')} en font partie`;
  readonly ids = (c: Community): string[] => c.friendMembers.map((f) => f.userId);

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.load());
    });
  }

  async load(refresher?: { target: { complete(): void } }): Promise<void> {
    try {
      const community = await firstValueFrom(this.communities.get(this.id()));
      this.community.set(community);
      this.loadError.set(false);
      if (community.role) {
        const [list, members, invitations] = await Promise.all([
          firstValueFrom(this.events.getCommunityEvents(this.id())).catch(() => []),
          firstValueFrom(this.communities.members(this.id())).catch(() => []),
          community.role === 'ADMIN' ? firstValueFrom(this.communities.invitations(this.id())).catch(() => []) : [],
        ]);
        this.list.set(list);
        this.members.set(members);
        this.invitations.set(invitations);
      }
    } catch {
      this.loadError.set(true);
    }
    refresher?.target.complete();
  }

  join(): Promise<void> {
    return this.act(async () => this.community.set(await firstValueFrom(this.communities.join(this.id()))));
  }

  async publish(): Promise<void> {
    const modal = await this.modals.create({
      component: EventFormComponent,
      componentProps: { communityId: this.id() },
    });
    await modal.present();
    if ((await modal.onWillDismiss()).data) {
      this.events.refreshEvents();
      await this.load();
    }
  }

  async invite(): Promise<void> {
    const modal = await this.modals.create({
      component: CommunityInviteComponent,
      componentProps: { communityId: this.id(), members: this.members().map((m) => m.userId) },
    });
    await modal.present();
    await modal.onWillDismiss();
    await this.load();
  }

  async openMember(member: CommunityMember): Promise<void> {
    const admin = this.community()?.role === 'ADMIN' && member.userId !== this.people.myId();
    if (!admin) {
      this.nav.person(member.userId, this.people.myId());
      return;
    }
    const sheet = await this.sheets.create({
      header: member.userName,
      buttons: [
        { text: 'Voir le profil', handler: () => this.nav.person(member.userId, this.people.myId()) },
        {
          text: member.role === 'ADMIN' ? 'Rétrograder' : 'Nommer admin',
          handler: () => {
            this.act(() =>
              firstValueFrom(
                this.communities.changeRole(this.id(), member.userId, member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN'),
              ),
            );
          },
        },
        {
          text: 'Retirer de la communauté',
          role: 'destructive',
          handler: () => {
            this.act(() => firstValueFrom(this.communities.removeMember(this.id(), member.userId)));
          },
        },
        { text: 'Annuler', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  revoke(invitation: CommunityInvitation): Promise<void> {
    return this.act(() => firstValueFrom(this.communities.revoke(this.id(), invitation.token)));
  }

  async menu(): Promise<void> {
    const c = this.community()!;
    const admin = c.role === 'ADMIN';
    const sheet = await this.sheets.create({
      buttons: [
        ...(admin
          ? [
              { text: 'Modifier', icon: 'create-outline', handler: () => this.edit() },
              { text: "Changer l'image", icon: 'image-outline', handler: () => this.pickPicture() },
              ...(c.pictureUrl
                ? [
                    {
                      text: "Retirer l'image",
                      icon: 'trash-outline',
                      handler: () => {
                        this.act(async () =>
                          this.community.set(await firstValueFrom(this.communities.removePicture(this.id()))),
                        );
                      },
                    },
                  ]
                : []),
            ]
          : []),
        {
          text: 'Quitter',
          icon: 'exit-outline',
          handler: () => this.confirm('Quitter la communauté ?', 'Quitter', '', () => this.leave(false)),
        },
        ...(admin
          ? [
              {
                text: 'Supprimer',
                icon: 'trash',
                role: 'destructive',
                handler: () =>
                  this.confirm(
                    'Supprimer la communauté ?',
                    'Supprimer pour tous',
                    'Ses événements et ses membres seront retirés. C’est définitif.',
                    () =>
                      this.act(async () => {
                        await firstValueFrom(this.communities.delete(this.id()));
                        this.nav.back();
                      }),
                  ),
              },
            ]
          : []),
        { text: 'Annuler', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  pickPicture(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => {
      const file = input.files?.[0];
      // wely-media crops it square; sending more than 1024 px only costs the upload.
      if (file)
        this.act(async () =>
          this.community.set(
            await firstValueFrom(this.communities.uploadPicture(this.id(), await downscalePhoto(file, 1024))),
          ),
        );
    };
    input.click();
  }

  private async edit(): Promise<void> {
    const modal = await this.modals.create({
      component: CommunityFormComponent,
      componentProps: { existing: this.community() },
    });
    await modal.present();
    const updated = (await modal.onWillDismiss<Community>()).data;
    if (updated) this.community.set(updated);
  }

  private async leave(deleteIfLast: boolean): Promise<void> {
    try {
      await firstValueFrom(this.communities.leave(this.id(), deleteIfLast));
      this.nav.back();
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.code : undefined;
      // The last member: leaving deletes it, which they are asked to confirm.
      if (code === 'SCL-BUS-016') {
        await this.confirm('Vous êtes le seul membre', 'Quitter et supprimer', communityErrorMessage(code)!, () =>
          this.leave(true),
        );
      } else {
        await this.say(communityErrorMessage(code) ?? "Vous n'avez pas pu quitter la communauté.");
      }
    }
  }

  private async confirm(header: string, action: string, message: string, run: () => unknown): Promise<void> {
    const alert = await this.alerts.create({
      header,
      message,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: action, role: 'destructive', handler: () => void run() },
      ],
    });
    await alert.present();
  }

  private async act(call: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await call();
      await this.load();
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.code : undefined;
      await this.say(communityErrorMessage(code) ?? "Ça n'a pas marché, réessayez.");
    } finally {
      this.busy.set(false);
    }
  }

  private async say(message: string): Promise<void> {
    const alert = await this.alerts.create({ header: 'Oups', message, buttons: ['OK'] });
    await alert.present();
  }
}
