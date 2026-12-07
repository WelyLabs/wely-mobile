import type { ElementRef, OnDestroy } from '@angular/core';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import {
  ActionSheetController,
  AlertController,
  IonBackButton,
  IonContent,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  ModalController,
} from '@ionic/angular';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { Subscription } from 'rxjs';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import { allDayLocalRange } from '../core/ui/all-day';
import { googleCalendarUrl, icsFileName, icsOf } from '../core/ui/calendar-export';
import { eventMediaError } from '../core/ui/event-media-errors';
import { startsInPast } from '../core/ui/past-date';
import { downscalePhoto } from '../core/ui/photo-resize';
import type { EventParticipants, FeedEvent, PollAnswer, PollSlot } from '../services/event.service';
import { EventService } from '../services/event.service';
import { MAP_STYLE_URL, MapLoader, toLngLat } from '../services/map-loader';
import { PollStreamService } from '../services/poll-stream.service';
import { ScheduleService } from '../services/schedule.service';
import { AvatarStackComponent } from '../ui/avatar-stack.component';
import { AvatarComponent } from '../ui/avatar.component';
import { capitalize, dayLabel, eventWhen, sameDay, startOfDay, timeRange } from '../ui/dates';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { EventCoverComponent } from '../ui/event-cover.component';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { PeopleService } from '../ui/people.service';

import { EventEditComponent } from './event-edit.component';
import { EventInviteComponent } from './event-invite.component';
import { LeaveEventComponent } from './leave-event.component';
import { ParticipantsComponent } from './participants.component';

const VISIBILITY: Record<string, { label: string; icon: string }> = {
  PUBLIC: { label: 'Public', icon: 'public' },
  FRIENDS: { label: 'Amis', icon: 'group' },
  PRIVATE: { label: 'Privé', icon: 'lock' },
  COMMUNITY: { label: 'Communauté', icon: 'groups' },
};

const ANSWERS: { value: PollAnswer; label: string }[] = [
  { value: 'YES', label: 'Oui' },
  { value: 'MAYBE', label: 'Peut-être' },
  { value: 'NO', label: 'Non' },
];

const LONG_DAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

/** An all-day event's label: « Samedi 17 octobre », or « Du samedi 17 au dimanche 18 octobre ». */
function allDayLabel(event: FeedEvent): string {
  const { start, end } = allDayLocalRange(event.startDate, event.endDate);
  const last = new Date(end.getTime() - 86_400_000);
  return sameDay(start, last)
    ? capitalize(LONG_DAY.format(start))
    : `Du ${LONG_DAY.format(start)} au ${LONG_DAY.format(last)}`;
}

/**
 * An event and everything one can do with it: join or leave, answer, vote on its date, see who
 * comes, talk in its group, split its costs.
 */
@Component({
  selector: 'app-event-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'event-detail.page.html',
  styleUrls: ['event-detail.page.scss'],
  imports: [
    AvatarComponent,
    AvatarStackComponent,
    EmptyStateComponent,
    EventCoverComponent,
    IonBackButton,
    IonContent,
    IconComponent,
    IonRefresher,
    IonRefresherContent,
    IonSegment,
    IonSegmentButton,
    IonSpinner,
  ],
})
export class EventDetailPage implements OnDestroy {
  private readonly events = inject(EventService);
  private readonly schedule = inject(ScheduleService);
  private readonly polls = inject(PollStreamService);
  private readonly modals = inject(ModalController);
  private readonly alerts = inject(AlertController);
  private readonly sheets = inject(ActionSheetController);
  private readonly mapLoader = inject(MapLoader);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);

  /** The route's `:id`. */
  readonly id = input.required<string>();
  readonly event = signal<FeedEvent | null>(null);
  readonly participants = signal<EventParticipants | null>(null);
  readonly conflicts = signal<FeedEvent[]>([]);
  readonly loadError = signal(false);
  readonly busy = signal(false);
  readonly answers = ANSWERS;
  readonly range = timeRange;
  readonly day = dayLabel;
  private readonly mapElement = viewChild<ElementRef<HTMLElement>>('map');
  private map?: MapLibreMap;
  private pollFollow?: Subscription;

  readonly myId = this.people.myId;
  readonly isOrganizer = computed(() => !!this.event() && this.event()!.organizerId === this.myId());
  readonly isParticipant = computed(
    () => this.isOrganizer() || !!this.participants()?.participantIds.includes(this.myId() ?? ''),
  );
  /** Invited and not answered yet: the page offers to join or to decline. */
  readonly isInvited = computed(
    () => !this.isParticipant() && !!this.participants()?.invitedIds?.includes(this.myId() ?? ''),
  );
  readonly openPoll = computed(() => this.event()?.poll?.status === 'OPEN');
  readonly isPast = computed(() => !!this.event() && this.event()!.endDate < new Date());
  readonly joinable = computed(() => this.event()?.kind !== 'BIRTHDAY');
  /** Friends one by one, but not to a community's event, a birthday, or what is over. */
  readonly canInvite = computed(
    () => this.isOrganizer() && !this.event()!.communityId && this.joinable() && (this.openPoll() || !this.isPast()),
  );
  readonly visibility = computed(() => VISIBILITY[this.event()?.visibility ?? '']);
  readonly when = computed(() => {
    const event = this.event();
    if (!event) return '';
    return event.allDay ? allDayLabel(event) : eventWhen(event.startDate, event.endDate);
  });
  /** « Aujourd'hui », « Demain », « Dans 9 jours », as the web's event header; nothing once begun or while polled. */
  readonly countdown = computed(() => {
    const event = this.event();
    if (!event || this.openPoll()) return null;
    const days = Math.round((startOfDay(event.startDate).getTime() - startOfDay(new Date()).getTime()) / 86_400_000);
    if (days < 0) return null;
    return days === 0 ? "Aujourd'hui" : days === 1 ? 'Demain' : `Dans ${days} jours`;
  });
  readonly isToday = computed(() => !!this.event() && sameDay(this.event()!.startDate, new Date()));
  readonly myResponse = computed<PollAnswer | null>(() => {
    const responses = this.event()?.responses;
    const me = this.myId() ?? '';
    if (!responses) return null;
    if (responses.yes.includes(me)) return 'YES';
    if (responses.maybe.includes(me)) return 'MAYBE';
    return responses.no.includes(me) ? 'NO' : null;
  });
  readonly friendsLine = computed(() =>
    (this.participants()?.friendsGoingIds ?? [])
      .slice(0, 3)
      .map((id) => this.people.name(id))
      .join(', '),
  );
  readonly faces = computed(() => {
    const p = this.participants();
    return p ? (p.participantIds.length ? p.participantIds : p.friendsGoingIds) : [];
  });
  readonly conflictTitles = computed(() =>
    this.conflicts()
      .map((e) => e.title)
      .join(', '),
  );

  constructor() {
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
    // The poll's live votes, until it closes.
    effect(() => {
      const open = this.openPoll();
      this.pollFollow?.unsubscribe();
      if (!open) return;
      this.pollFollow = this.polls.follow(this.id()).subscribe({
        next: (poll) => {
          this.event.update((e) => (e ? { ...e, poll } : e));
          if (poll.status === 'CLOSED') this.load(this.id());
        },
        error: () => undefined,
      });
    });
    // The little map, once the event has coordinates.
    effect(() => {
      const element = this.mapElement()?.nativeElement;
      const coordinates = this.event()?.coordinates;
      if (element && coordinates && !this.map) this.showMap(element, toLngLat(coordinates));
    });
  }

  ngOnDestroy(): void {
    this.pollFollow?.unsubscribe();
    this.map?.remove();
  }

  async load(id: string, refresher?: { target: { complete(): void } }): Promise<void> {
    try {
      const [event, participants] = await Promise.all([
        firstValueFrom(this.events.getEvent(id)),
        firstValueFrom(this.events.getParticipants(id)).catch(() => null),
      ]);
      this.event.set(event);
      this.participants.set(participants);
      this.loadError.set(false);
      if (event.poll?.status !== 'OPEN') {
        this.conflicts.set(await firstValueFrom(this.schedule.getConflicts(id)).catch(() => []));
      }
    } catch {
      if (!this.event()) this.loadError.set(true);
    }
    refresher?.target.complete();
  }

  async toggle(): Promise<void> {
    await this.run(async () => {
      this.event.set(await firstValueFrom(this.events.toggleSubscriptionById(this.id())));
      await this.reloadParticipants();
      this.events.refreshEvents();
    });
  }

  async respond(answer: PollAnswer): Promise<void> {
    await this.run(async () => {
      this.event.set(await firstValueFrom(this.events.respond(this.id(), answer)));
      await this.reloadParticipants();
      this.events.refreshEvents();
    });
  }

  async declineInvitation(): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.events.withdrawInvitation(this.id(), this.myId()!));
      this.events.refreshEvents();
      // A private event is no longer the viewer's to see.
      if (this.event()?.visibility === 'PRIVATE') this.nav.back();
      else await this.reloadParticipants();
    });
  }

  // --- Poll -----------------------------------------------------------------

  answerFor(slot: PollSlot): PollAnswer | null {
    const me = this.myId() ?? '';
    if (slot.yes.includes(me)) return 'YES';
    if (slot.maybe.includes(me)) return 'MAYBE';
    return slot.no.includes(me) ? 'NO' : null;
  }

  slotPast(slot: PollSlot): boolean {
    return startsInPast(slot.start);
  }

  /** The ballot is the whole set of answers: the others are sent again with the new one. */
  async vote(slot: PollSlot, answer: PollAnswer): Promise<void> {
    const event = this.event();
    if (!event?.poll) return;
    const answers: Record<string, PollAnswer> = {};
    for (const other of event.poll.slots) {
      const existing = other.id === slot.id ? answer : this.answerFor(other);
      if (existing) answers[other.id] = existing;
    }
    await this.run(async () => {
      const poll = await firstValueFrom(this.events.vote(event.id, answers));
      this.event.update((e) => (e ? { ...e, poll } : e));
    });
  }

  async fix(slot: PollSlot): Promise<void> {
    await this.run(async () => {
      this.event.set(await firstValueFrom(this.events.fixDate(this.id(), slot.id)));
      this.events.refreshEvents();
    });
  }

  // --- Sheets and menu ------------------------------------------------------

  async showParticipants(): Promise<void> {
    const modal = await this.modals.create({
      component: ParticipantsComponent,
      componentProps: { participants: this.participants(), organizerId: this.event()!.organizerId },
      breakpoints: [0, 0.5, 1],
      initialBreakpoint: 0.5,
    });
    await modal.present();
    const person = (await modal.onWillDismiss<string>()).data;
    if (person) this.nav.person(person, this.myId());
  }

  async invite(): Promise<void> {
    const p = this.participants();
    const modal = await this.modals.create({
      component: EventInviteComponent,
      componentProps: { event: this.event(), participantIds: p?.participantIds ?? [], invitedIds: p?.invitedIds ?? [] },
    });
    await modal.present();
    await modal.onWillDismiss();
    await this.reloadParticipants();
  }

  async edit(): Promise<void> {
    const modal = await this.modals.create({ component: EventEditComponent, componentProps: { event: this.event() } });
    await modal.present();
    const updated = (await modal.onWillDismiss<FeedEvent>()).data;
    if (updated) {
      this.event.set(updated);
      this.events.refreshEvents();
      this.conflicts.set(await firstValueFrom(this.schedule.getConflicts(updated.id)).catch(() => []));
    }
  }

  async leave(): Promise<void> {
    const modal = await this.modals.create({
      component: LeaveEventComponent,
      componentProps: { event: this.event(), participants: this.participants() },
      breakpoints: [0, 0.6, 1],
      initialBreakpoint: 0.6,
    });
    await modal.present();
    const result = (await modal.onWillDismiss<{ deleted: boolean; event: FeedEvent | null }>()).data;
    if (!result) return;
    this.events.refreshEvents();
    if (result.deleted) this.nav.back();
    else {
      if (result.event) this.event.set(result.event);
      await this.reloadParticipants();
    }
  }

  async menu(): Promise<void> {
    const event = this.event()!;
    const buttons = [
      { text: 'Partager', handler: () => this.share() },
      ...(this.canInvite() ? [{ text: 'Inviter des amis', handler: () => this.invite() }] : []),
      ...(this.isOrganizer()
        ? [
            { text: 'Changer la couverture', handler: () => this.pickCover() },
            ...(event.image
              ? [
                  {
                    text: 'Retirer la couverture',
                    role: 'destructive',
                    handler: () => this.removeCover(),
                  },
                ]
              : []),
            { text: "Quitter l'événement", handler: () => this.leave() },
            { text: 'Supprimer', role: 'destructive', handler: () => this.confirmDelete() },
          ]
        : []),
      { text: 'Annuler', role: 'cancel' },
    ];
    const sheet = await this.sheets.create({ buttons });
    await sheet.present();
  }

  async addToCalendar(): Promise<void> {
    const event = this.event()!;
    const sheet = await this.sheets.create({
      header: 'Ajouter à mon calendrier',
      buttons: [
        { text: 'Calendrier du téléphone (.ics)', handler: () => this.downloadIcs(event) },
        { text: 'Google Agenda', handler: () => window.open(googleCalendarUrl(event, this.eventUrl()), '_blank') },
        { text: 'Annuler', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  directions(): void {
    const c = this.event()!.coordinates!;
    window.open(`https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`, '_blank');
  }

  // --- Cover ----------------------------------------------------------------

  pickCover(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = () => input.files?.[0] && this.uploadCover(input.files[0]);
    input.click();
  }

  private async uploadCover(file: File): Promise<void> {
    await this.run(
      async () => this.event.set(await firstValueFrom(this.events.uploadCover(this.id(), await downscalePhoto(file)))),
      (error) => eventMediaError(error, "La couverture n'a pas pu être enregistrée."),
    );
  }

  private async removeCover(): Promise<void> {
    await this.run(async () => {
      await firstValueFrom(this.events.removeCover(this.id()));
      this.event.update((e) => (e ? { ...e, image: null } : e));
    });
  }

  private async confirmDelete(): Promise<void> {
    const alert = await this.alerts.create({
      header: "Supprimer l'événement ?",
      message: 'Les participants ne le verront plus. Cette action est définitive.',
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Supprimer pour tout le monde',
          role: 'destructive',
          handler: () =>
            this.run(async () => {
              await firstValueFrom(this.events.deleteEvent(this.id()));
              this.events.refreshEvents();
              this.nav.back();
            }),
        },
      ],
    });
    await alert.present();
  }

  private async share(): Promise<void> {
    const url = this.eventUrl();
    if (navigator.share) await navigator.share({ title: this.event()!.title, url }).catch(() => undefined);
    else await navigator.clipboard?.writeText(url);
  }

  private downloadIcs(event: FeedEvent): void {
    const file = new Blob([icsOf(event, this.eventUrl(), new Date())], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = icsFileName(event.title);
    link.click();
    URL.revokeObjectURL(link.href);
  }

  private eventUrl(): string {
    return `${environment.webUrl}/event/${this.id()}`;
  }

  private async reloadParticipants(): Promise<void> {
    this.participants.set(
      await firstValueFrom(this.events.getParticipants(this.id())).catch(() => this.participants()),
    );
  }

  private async showMap(element: HTMLElement, center: [number, number]): Promise<void> {
    try {
      const maplibre = await this.mapLoader.load();
      this.map = new maplibre.Map({ container: element, style: MAP_STYLE_URL, center, zoom: 14.5, interactive: false });
      const pin = document.createElement('span');
      pin.className = 'wely-pin';
      pin.style.background = '#f97316';
      new maplibre.Marker({ element: pin, anchor: 'bottom' }).setLngLat(center).addTo(this.map);
    } catch {
      // No map: the address stays.
    }
  }

  /** Runs an action, showing why it failed. */
  private async run(
    action: () => Promise<void>,
    message: (error: unknown) => string = () => "Ça n'a pas marché, réessayez.",
  ): Promise<void> {
    this.busy.set(true);
    try {
      await action();
    } catch (error) {
      const alert = await this.alerts.create({ header: 'Oups', message: message(error), buttons: ['OK'] });
      await alert.present();
    } finally {
      this.busy.set(false);
    }
  }
}
