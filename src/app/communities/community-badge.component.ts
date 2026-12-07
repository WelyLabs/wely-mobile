import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { initialsOf } from '../core/ui/avatar';
import { eventTint } from '../core/ui/event-tint';
import type { Community } from '../models/community.model';

/** A community's picture, or its initials on its colour while there is none or it loads. */
@Component({
  selector: 'app-community-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span>{{ initials() }}</span>
    @if (community().pictureUrl; as url) {
      <img [src]="url" alt="" (error)="$any($event.target).hidden = true" />
    }
  `,
  host: {
    'aria-hidden': 'true',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.border-radius.px]': 'size() * 0.28',
    '[style.font-size.px]': 'size() * 0.36',
    '[style.background]': 'tint()',
  },
  styles: `
    :host {
      position: relative;
      display: inline-grid;
      place-items: center;
      flex: none;
      overflow: hidden;
      color: #fff;
      font-weight: 700;
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
})
export class CommunityBadgeComponent {
  readonly community = input.required<Community>();
  readonly size = input(44);
  readonly initials = computed(() => initialsOf(this.community().name));
  readonly tint = computed(() => eventTint(this.community().communityId));
}
