import type { ElementRef, OnDestroy } from '@angular/core';
import { ChangeDetectionStrategy, Component, afterNextRender, inject, signal, viewChild } from '@angular/core';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import { firstValueFrom } from 'rxjs';

import type { FeedEvent } from '../services/event.service';
import { EventService } from '../services/event.service';
import type { MapLibre } from '../services/map-loader';
import { DEFAULT_CENTER, MAP_STYLE_URL, MapLoader, foldAttribution, toLngLat } from '../services/map-loader';
/** Upcoming events on a map; moving the map loads its area. */
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { PeopleService } from '../ui/people.service';

@Component({
  selector: 'app-events-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div #map class="map"></div>
    @if (error()) {
      <p class="card notice">La carte n'a pas pu se charger.</p>
    }
    @if (selected(); as event) {
      <button class="card selected" (click)="nav.event(event.id)">
        <span class="date">
          <strong>{{ event.startDate.getDate() }}</strong>
          <small>{{ month(event.startDate) }}</small>
        </span>
        <span class="grow">
          <strong class="ellipsis">{{ event.title }}</strong>
          <small class="muted ellipsis">{{ event.location }}</small>
        </span>
        <app-icon name="chevron_right" class="faint" aria-hidden="true" />
      </button>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      height: 100%;
    }
    .map {
      position: absolute;
      inset: 0;
    }
    .notice,
    .selected {
      position: absolute;
      left: 16px;
      right: 16px;
      bottom: 16px;
      padding: 12px;
    }
    .selected {
      display: flex;
      align-items: center;
      gap: 12px;
      color: var(--ink);
      font: inherit;
      text-align: start;
      .grow {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
    }
    .date {
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: 46px;
      strong {
        font-size: 20px;
      }
      small {
        font-size: 9px;
        font-weight: 700;
        color: var(--brand-orange);
      }
    }
  `,
})
export class EventsMapComponent implements OnDestroy {
  private readonly events = inject(EventService);
  private readonly loader = inject(MapLoader);
  private readonly people = inject(PeopleService);
  readonly nav = inject(NavService);
  private readonly container = viewChild.required<ElementRef<HTMLElement>>('map');
  readonly selected = signal<FeedEvent | null>(null);
  readonly error = signal(false);
  private map?: MapLibreMap;
  private markers: Marker[] = [];
  private timer?: ReturnType<typeof setTimeout>;

  readonly month = (date: Date): string =>
    new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(date).replace('.', '').toUpperCase();

  constructor() {
    afterNextRender(() => this.start());
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    this.map?.remove();
  }

  private async start(): Promise<void> {
    try {
      const maplibre = await this.loader.load();
      this.map = new maplibre.Map({
        container: this.container().nativeElement,
        style: MAP_STYLE_URL,
        center: toLngLat(DEFAULT_CENTER),
        zoom: 11,
        attributionControl: { compact: true },
      });
      this.map.addControl(new maplibre.GeolocateControl({}), 'top-right');
      this.map.once('idle', () => foldAttribution(this.container().nativeElement));
      this.map.on('moveend', () => {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.loadArea(maplibre), 250);
      });
      this.map.on('click', () => this.selected.set(null));
      this.loadArea(maplibre);
    } catch {
      this.error.set(true);
    }
  }

  private async loadArea(maplibre: MapLibre): Promise<void> {
    const bounds = this.map?.getBounds();
    if (!bounds) return;
    const found = await firstValueFrom(
      this.events.getMapEvents({
        south: bounds.getSouth(),
        west: bounds.getWest(),
        north: bounds.getNorth(),
        east: bounds.getEast(),
      }),
    ).catch(() => null);
    if (!found || !this.map) return;
    this.markers.forEach((m) => m.remove());
    this.markers = found
      .filter((e) => e.coordinates)
      .map((event) => {
        const pin = document.createElement('button');
        pin.className = 'wely-pin';
        pin.setAttribute('aria-label', event.title);
        pin.style.background = event.organizerId === this.people.myId() ? '#3b82f6' : '#f97316';
        pin.addEventListener('click', (click) => {
          click.stopPropagation();
          this.selected.set(event);
        });
        return new maplibre.Marker({ element: pin, anchor: 'bottom' })
          .setLngLat(toLngLat(event.coordinates!))
          .addTo(this.map!);
      });
  }
}
