import type { ElementRef, OnDestroy } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, viewChild } from '@angular/core';
import {
  AlertController,
  IonContent,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  ModalController,
} from '@ionic/angular';
import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../core/auth/auth.service';
import { formatCents } from '../core/ui/money';
import { downscalePhoto } from '../core/ui/photo-resize';
import { upgradeLine } from '../models/friendship-insights.model';
import { AvatarService } from '../services/avatar.service';
import type { FeedEvent, ProfileSummary } from '../services/event.service';
import { EventService } from '../services/event.service';
import { MAP_STYLE_URL, MapLoader, foldAttribution, toLngLat } from '../services/map-loader';
import type { ProfileAbout } from '../services/user.service';
import { UserService } from '../services/user.service';
import { AvatarStackComponent } from '../ui/avatar-stack.component';
import { AvatarComponent } from '../ui/avatar.component';
import { capitalize, dayLabel, startOfDay, time } from '../ui/dates';
import { EventTileComponent } from '../ui/event-tile.component';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { NotificationBellComponent } from '../ui/notification-bell.component';
import { PeopleService } from '../ui/people.service';
import { ProfileHeroComponent } from '../ui/profile-hero.component';

import { EditAboutComponent } from './edit-about.component';
import { EditProfileComponent } from './edit-profile.component';

const UPGRADE_EMOJI: Record<string, string> = { INTIMATE: '💝', CLOSE: '🧡', FRIEND: '🤝' };

/** The member's own page: who they are, their year in Wely, their circle and places, settings. */
@Component({
  selector: 'app-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'profile.page.html',
  styleUrls: ['profile.page.scss'],
  imports: [
    AvatarComponent,
    AvatarStackComponent,
    IonContent,
    IconComponent,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    EventTileComponent,
    NotificationBellComponent,
    ProfileHeroComponent,
  ],
})
export class ProfilePage implements OnDestroy {
  private readonly events = inject(EventService);
  private readonly users = inject(UserService);
  private readonly avatars = inject(AvatarService);
  private readonly auth = inject(AuthService);
  private readonly modals = inject(ModalController);
  private readonly alerts = inject(AlertController);
  private readonly mapLoader = inject(MapLoader);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);
  private readonly mapElement = viewChild<ElementRef<HTMLElement>>('map');
  private map?: MapLibreMap;

  readonly summary = signal<ProfileSummary | null>(null);
  readonly about = signal<ProfileAbout | null>(null);
  readonly uploading = signal(false);
  readonly me = this.people.me;
  readonly displayName = computed(() => {
    const me = this.me();
    return me ? `${me.firstName ?? ''} ${me.lastName ?? ''}`.trim() || me.userName : '';
  });
  /** « novembre 2026 ». */
  readonly since = computed(() => {
    const joined = this.me()?.joinedDate;
    const date = joined ? new Date(joined) : null;
    return date && !isNaN(date.getTime())
      ? new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(date)
      : '';
  });
  readonly located = computed(() => (this.summary()?.places ?? []).filter((p) => p.coordinates));
  readonly upgradeText = (userId: string, upgrade: { closeness: string; at: string }): string =>
    upgradeLine(this.people.plainName(userId), upgrade as never);
  readonly upgradeEmoji = (closeness: string): string => UPGRADE_EMOJI[closeness] ?? '';
  readonly medals = ['🥇', '🥈', '🥉'];
  readonly newFriendIds = (s: ProfileSummary): string[] => (s.newFriendsThisYear ?? []).map((f) => f.userId);
  readonly money = (cents: number): string => (cents >= 0 ? '+' : '−') + formatCents(Math.abs(cents));
  /** « nov. 2026 », as the web's memories. */
  readonly monthOf = (e: FeedEvent): string =>
    new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric' }).format(e.startDate);
  /** « Aujourd'hui », « Demain », « Dans 3 jours »; nothing past a fortnight or while polled. */
  readonly countdown = (e: FeedEvent): string | null => {
    if (e.poll?.status === 'OPEN') return 'Date à fixer';
    const days = Math.round((startOfDay(e.startDate).getTime() - startOfDay(new Date()).getTime()) / 86_400_000);
    if (days < 0 || days > 14) return null;
    return days === 0 ? "Aujourd'hui" : days === 1 ? 'Demain' : `Dans ${days} jours`;
  };
  /** « Mer. 2 déc. · 19:00 » under an upcoming card, whose badge already says how soon. */
  readonly upcomingLine = (e: FeedEvent): string => {
    if (e.poll?.status === 'OPEN') return 'Date en sondage';
    const day = capitalize(
      new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }).format(e.startDate),
    );
    return e.allDay ? day : `${day} · ${time(e.startDate)}`;
  };
  readonly when = (e: FeedEvent): string => (e.poll?.status === 'OPEN' ? 'Date en sondage' : dayLabel(e.startDate));

  constructor() {
    effect(() => {
      const element = this.mapElement()?.nativeElement;
      const places = this.located();
      if (element && places.length && !this.map)
        this.showMap(
          element,
          places.map((p) => toLngLat(p.coordinates!)),
        );
    });
  }

  ionViewWillEnter(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  async load(refresher?: { target: { complete(): void } }): Promise<void> {
    const [summary, about] = await Promise.all([
      firstValueFrom(this.events.getMySummary()).catch(() => this.summary()),
      firstValueFrom(this.users.getAbout()).catch(() => this.about()),
    ]);
    this.summary.set(summary);
    this.about.set(about);
    refresher?.target.complete();
  }

  async edit(): Promise<void> {
    const modal = await this.modals.create({ component: EditProfileComponent, componentProps: { profile: this.me() } });
    await modal.present();
  }

  async editAbout(): Promise<void> {
    const modal = await this.modals.create({
      component: EditAboutComponent,
      componentProps: { about: this.about() ?? { bio: null, interests: [] } },
    });
    await modal.present();
    const saved = (await modal.onWillDismiss<ProfileAbout>()).data;
    if (saved) this.about.set(saved);
  }

  pickPicture(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      this.uploading.set(true);
      try {
        const small = await downscalePhoto(file, 800);
        await firstValueFrom(this.users.uploadAvatar(new File([small], 'avatar.jpg', { type: 'image/jpeg' })));
        this.avatars.invalidate(this.me()!.id);
      } catch {
        const alert = await this.alerts.create({
          header: 'Oups',
          message: "La photo n'a pas pu être enregistrée.",
          buttons: ['OK'],
        });
        await alert.present();
      } finally {
        this.uploading.set(false);
      }
    };
    input.click();
  }

  async signOut(): Promise<void> {
    await this.auth.logout();
  }

  /**
   * The places as dots; places too close to tell apart at the current zoom merge into one bubble
   * with their count, which splits as one zooms in (two fingers, as on the web).
   */
  private async showMap(element: HTMLElement, points: [number, number][]): Promise<void> {
    try {
      const maplibre = await this.mapLoader.load();
      const map = new maplibre.Map({
        container: element,
        style: MAP_STYLE_URL,
        center: points[0],
        zoom: 10,
        cooperativeGestures: true,
        attributionControl: { compact: true },
      });
      this.map = map;
      // Folded behind its (i): unfolded, the credits cover the bottom of a small map.
      map.once('idle', () => foldAttribution(element));
      if (points.length > 1) {
        const bounds = points.reduce((b, p) => b.extend(p), new maplibre.LngLatBounds(points[0], points[0]));
        map.fitBounds(bounds, { padding: 40, maxZoom: 13, animate: false });
      }
      map.on('load', () => {
        map.addSource('places', {
          type: 'geojson',
          data: {
            type: 'FeatureCollection',
            features: points.map((coordinates) => ({
              type: 'Feature',
              properties: {},
              geometry: { type: 'Point', coordinates },
            })),
          },
          cluster: true,
          clusterRadius: 28,
        });
        map.addLayer({
          id: 'places-clusters',
          type: 'circle',
          source: 'places',
          filter: ['has', 'point_count'],
          paint: {
            'circle-color': '#b168e4',
            'circle-radius': 14,
            'circle-stroke-width': 3,
            'circle-stroke-color': '#fff',
          },
        });
        map.addLayer({
          id: 'places-count',
          type: 'symbol',
          source: 'places',
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-font': ['Noto Sans Bold'],
            'text-size': 12,
          },
          paint: { 'text-color': '#fff' },
        });
        map.addLayer({
          id: 'places-dots',
          type: 'circle',
          source: 'places',
          filter: ['!', ['has', 'point_count']],
          paint: {
            'circle-color': '#b168e4',
            'circle-radius': 6,
            'circle-stroke-width': 3,
            'circle-stroke-color': '#fff',
          },
        });
        // A bubble tapped: zoom in until its places come apart.
        map.on('click', 'places-clusters', async (event) => {
          const feature = event.features?.[0];
          const source = map.getSource('places') as GeoJSONSource | undefined;
          if (!feature || !source) return;
          const zoom = await source.getClusterExpansionZoom(feature.properties['cluster_id'] as number);
          map.easeTo({ center: (feature.geometry as unknown as { coordinates: [number, number] }).coordinates, zoom });
        });
      });
    } catch {
      // The list of places stays.
    }
  }
}
