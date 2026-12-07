import { ChangeDetectionStrategy, Component, inject, model, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import type { Coordinates, Place } from '../models/place.model';
import { GeocodingService } from '../services/geocoding.service';
import { IconComponent } from '../ui/icon.component';
/** A place typed freely, or picked among the suggestions, which gives it coordinates. */
@Component({
  selector: 'app-location-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <label class="row field">
      <app-icon
        [name]="coordinates() ? 'location_on.fill' : 'location_on'"
        [class.picked]="coordinates()"
        aria-hidden="true"
      />
      <input
        class="grow"
        placeholder="Lieu"
        aria-label="Lieu"
        [value]="label()"
        (input)="type($any($event.target).value)"
      />
    </label>
    @if (suggestions().length) {
      <ul class="card">
        @for (place of suggestions(); track $index) {
          <li>
            <button (click)="pick(place)">{{ place.label }}</button>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .field {
      gap: 8px;
      input {
        border: 0;
        background: none;
        color: inherit;
        font: inherit;
        outline: none;
      }
      .picked {
        color: var(--brand-orange);
      }
    }
    ul {
      margin: 6px 0 0;
      padding: 4px 0;
      list-style: none;
    }
    button {
      width: 100%;
      padding: 10px 14px;
      border: 0;
      background: none;
      color: var(--ink);
      font: inherit;
      font-size: 15px;
      text-align: start;
    }
  `,
})
export class LocationFieldComponent {
  private readonly geocoding = inject(GeocodingService);
  readonly label = model('');
  readonly coordinates = model<Coordinates | null>(null);
  readonly suggestions = signal<Place[]>([]);
  private timer?: ReturnType<typeof setTimeout>;

  type(text: string): void {
    this.label.set(text);
    this.coordinates.set(null);
    clearTimeout(this.timer);
    if (text.trim().length < 3) {
      this.suggestions.set([]);
      return;
    }
    this.timer = setTimeout(async () => {
      try {
        this.suggestions.set(await firstValueFrom(this.geocoding.search(text.trim())));
      } catch {
        this.suggestions.set([]);
      }
    }, 300);
  }

  pick(place: Place): void {
    this.label.set(place.label);
    this.coordinates.set(place.coordinates);
    this.suggestions.set([]);
  }
}
