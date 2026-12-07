import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { environment } from '../../environments/environment';
import { eventTint } from '../core/ui/event-tint';
import type { FeedEvent } from '../services/event.service';

import { IconComponent } from './icon.component';

/** A symbol guessed from the title, for a coverless event. */
const SYMBOLS: [string, string][] = [
  ['ciné', 'movie'],
  ['film', 'movie'],
  ['concert', 'music_note'],
  ['musique', 'music_note'],
  ['vinyle', 'album'],
  ['rando', 'hiking'],
  ['balade', 'hiking'],
  ['vélo', 'directions_bike'],
  ['vtt', 'directions_bike'],
  ['foot', 'sports_soccer'],
  ['brunch', 'local_cafe'],
  ['café', 'local_cafe'],
  ['resto', 'restaurant'],
  ['dîner', 'restaurant'],
  ['raclette', 'restaurant'],
  ['pique-nique', 'shopping_basket'],
  ['jeux', 'casino'],
  ['afterwork', 'wine_bar'],
  ['apéro', 'wine_bar'],
  ['bar', 'wine_bar'],
  ['anniv', 'redeem'],
  ['voyage', 'flight'],
  ['week-end', 'work'],
  ['plage', 'light_mode'],
  ['expo', 'palette'],
  ['sport', 'fitness_center'],
];

export function eventSymbol(title: string): string {
  const t = title.toLowerCase();
  return SYMBOLS.find(([word]) => t.includes(word))?.[1] ?? 'auto_awesome';
}

/** A cover path on wely-web (demo covers), or the signed URL as it is. */
export function coverUrl(image: string | null | undefined): string | null {
  if (!image) return null;
  return image.startsWith('/') ? environment.webUrl + image : image;
}

/** The event's cover, or its gradient with a symbol; projected content floats over it. */
@Component({
  selector: 'app-event-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    @if (url(); as src) {
      <img [src]="src" alt="" (error)="$any($event.target).hidden = true" />
    } @else {
      <app-icon [name]="symbol()" aria-hidden="true" [style.font-size.px]="height() * 0.35" />
    }
    <ng-content />
  `,
  host: { '[style.height.px]': 'height()', '[style.background]': 'tint()' },
  styles: `
    :host {
      position: relative;
      display: block;
      overflow: hidden;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    app-icon {
      position: absolute;
      right: 12px;
      bottom: 12px;
      color: rgba(255, 255, 255, 0.35);
    }
  `,
})
export class EventCoverComponent {
  readonly event = input.required<FeedEvent>();
  readonly height = input(180);
  readonly url = computed(() => coverUrl(this.event().image));
  readonly tint = computed(() => eventTint(this.event().id));
  readonly symbol = computed(() => eventSymbol(this.event().title));
}
