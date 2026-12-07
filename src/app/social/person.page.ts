import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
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
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { dayMonthLabel } from '../models/birthday.model';
import type { Closeness, SocialPerson } from '../models/friendship.model';
import { CLOSENESS_HINTS, CLOSENESS_LABELS, closenessOptions } from '../models/friendship.model';
import type { UserNodeDTO } from '../models/user.model';
import { CelebrationService } from '../services/celebration.service';
import type { FeedEvent, FriendOverview } from '../services/event.service';
import { EventService } from '../services/event.service';
import { SocialService } from '../services/social.service';
import type { FriendProfile } from '../services/user.service';
import { UserService } from '../services/user.service';
import { AvatarComponent } from '../ui/avatar.component';
import { CompactEventRowComponent } from '../ui/compact-event-row.component';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { OutingService } from '../ui/outing.service';
import { PeopleService } from '../ui/people.service';
import { ProfileHeroComponent } from '../ui/profile-hero.component';

import { FriendCalendarComponent } from './friend-calendar.component';

const MONTH_YEAR = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

/** Someone's profile: who they are, where we stand, what we share and what they have planned. */
@Component({
  selector: 'app-person',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'person.page.html',
  styleUrls: ['person.page.scss'],
  imports: [
    AvatarComponent,
    CompactEventRowComponent,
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
    IonToolbar,
    ProfileHeroComponent,
  ],
})
export class PersonPage {
  private readonly social = inject(SocialService);
  private readonly users = inject(UserService);
  private readonly events = inject(EventService);
  private readonly modals = inject(ModalController);
  private readonly alerts = inject(AlertController);
  private readonly sheets = inject(ActionSheetController);
  private readonly outing = inject(OutingService);
  private readonly celebrations = inject(CelebrationService);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);

  /** The route's `:id`. */
  readonly id = input.required<string>();
  /** « Proposer une sortie » from a link: the form opens once the page has loaded. */
  readonly propose = input<string>();
  private proposed = false;
  readonly person = signal<SocialPerson | null>(null);
  readonly profile = signal<FriendProfile | null>(null);
  readonly overview = signal<FriendOverview | null>(null);
  readonly mutual = signal<UserNodeDTO[]>([]);
  readonly loadError = signal(false);
  readonly busy = signal(false);

  readonly isFriend = computed(() => this.person()?.relationStatus === 'FRIENDS');
  readonly displayName = computed(() => {
    const p = this.profile();
    const full = p ? `${p.firstName ?? ''} ${p.lastName ?? ''}`.trim() : '';
    return full || this.person()?.userName || '';
  });
  readonly since = computed(() => {
    const since = this.person()?.since;
    if (!since || !this.isFriend()) return null;
    const date = new Date(since.length === 10 ? `${since}T00:00:00` : since);
    return isNaN(date.getTime()) ? null : MONTH_YEAR.format(date);
  });
  readonly birthday = computed(() => {
    const b = this.profile()?.birthday;
    return b ? dayMonthLabel(b.month, b.day) : null;
  });
  readonly closeness = computed<Closeness>(() => this.person()?.closeness ?? 'FRIEND');
  readonly labels = CLOSENESS_LABELS;
  readonly hints = CLOSENESS_HINTS;
  readonly sections = computed(() => {
    const o = this.overview();
    if (!o) return [];
    return [
      { title: 'Bientôt ensemble', events: o.upcomingTogether },
      { title: 'Ses prochaines sorties', events: o.friendUpcoming },
      { title: 'Souvenirs communs', events: o.memoriesTogether },
    ].filter((s) => s.events.length);
  });

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  async load(id = this.id(), refresher?: { target: { complete(): void } }): Promise<void> {
    try {
      const person = await firstValueFrom(this.social.getPerson(id));
      this.person.set(person);
      this.loadError.set(false);
      const [profile, mutual, overview] = await Promise.all([
        firstValueFrom(this.users.getFriendProfile(id)).catch(() => null),
        firstValueFrom(this.social.getMutualFriends(id)).catch(() => []),
        person.relationStatus === 'FRIENDS'
          ? firstValueFrom(this.events.getFriendOverview(id)).catch(() => null)
          : null,
      ]);
      this.profile.set(profile);
      this.mutual.set(mutual);
      this.overview.set(overview);
      if (this.propose() === '1' && !this.proposed && person.relationStatus === 'FRIENDS') {
        this.proposed = true;
        this.proposeOuting();
      }
    } catch {
      this.loadError.set(true);
    }
    refresher?.target.complete();
  }

  accept(): Promise<void> {
    return this.act(() => firstValueFrom(this.social.acceptFriend(this.id())));
  }

  reject(): Promise<void> {
    return this.act(() => firstValueFrom(this.social.rejectFriend(this.id())));
  }

  cancel(): Promise<void> {
    return this.act(() => firstValueFrom(this.social.removeFriend(this.id())));
  }

  add(): Promise<void> {
    const p = this.person()!;
    return this.act(() => firstValueFrom(this.social.sendFriendRequest(`${p.userName}#${p.hashtag}`)));
  }

  async proposeOuting(): Promise<void> {
    const created = await this.outing.propose(this.id());
    if (created) {
      this.events.refreshEvents();
      this.nav.event(created.id);
    }
  }

  async showCalendar(): Promise<void> {
    const modal = await this.modals.create({
      component: FriendCalendarComponent,
      componentProps: { userId: this.id(), name: this.person()?.userName },
    });
    await modal.present();
  }

  async changeCloseness(): Promise<void> {
    const p = this.person()!;
    const options = closenessOptions({
      closeness: this.closeness(),
      proposal: p.proposal,
      proposedByFriend: p.proposedByFriend,
    });
    const sheet = await this.sheets.create({
      header: 'Proximité',
      buttons: [
        ...options.map((o) => ({
          text: o.label,
          handler: () => {
            this.act(() => firstValueFrom(this.social.requestCloseness(this.id(), o.closeness)));
          },
        })),
        { text: 'Annuler', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  async acceptCloseness(): Promise<void> {
    await this.act(async () => {
      const accepted = await firstValueFrom(this.social.acceptCloseness(this.id()));
      this.celebrations.celebrateCloseness(this.person()!.userName, accepted.closeness);
    });
  }

  declineCloseness(): Promise<void> {
    return this.act(() => firstValueFrom(this.social.declineCloseness(this.id())));
  }

  async menu(): Promise<void> {
    const sheet = await this.sheets.create({
      buttons: [
        {
          text: 'Retirer des amis',
          role: 'destructive',
          icon: 'person-remove-outline',
          handler: () => this.confirmRemoval(),
        },
        { text: 'Annuler', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  openEvent(event: FeedEvent): void {
    this.nav.event(event.id);
  }

  private async confirmRemoval(): Promise<void> {
    const alert = await this.alerts.create({
      header: `Retirer ${this.person()?.userName} de vos amis ?`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Retirer',
          role: 'destructive',
          handler: () => this.act(() => firstValueFrom(this.social.removeFriend(this.id()))),
        },
      ],
    });
    await alert.present();
  }

  private async act(call: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await call();
      await this.load();
      this.people.load().catch(() => undefined);
    } catch (error) {
      // 409: the friend changed the friendship at the same time.
      const message =
        error instanceof HttpErrorResponse && error.status === 409
          ? 'La situation a changé entre-temps : la page est à jour.'
          : "Ça n'a pas marché, réessayez.";
      await this.load();
      const alert = await this.alerts.create({ header: 'Oups', message, buttons: ['OK'] });
      await alert.present();
    } finally {
      this.busy.set(false);
    }
  }
}
