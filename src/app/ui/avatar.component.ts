import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { initialsOf } from '../core/ui/avatar';
import { AvatarService } from '../services/avatar.service';

import { PeopleService } from './people.service';

/** A round picture, or initials on the brand gradient. */
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="initials">{{ initials() }}</span>
    @if (picture(); as url) {
      <img [src]="url" alt="" (error)="$any($event.target).hidden = true" />
    }
  `,
  host: {
    'aria-hidden': 'true',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.font-size.px]': 'size() * 0.38',
  },
  styles: `
    :host {
      position: relative;
      display: inline-grid;
      place-items: center;
      flex: none;
      border-radius: 50%;
      overflow: hidden;
      /* As wely-web: initials on the brand gradient, which a transparent picture lets through. */
      background: var(--accent-gradient);
      color: #fff;
      font-weight: 600;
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
export class AvatarComponent {
  private readonly people = inject(PeopleService);
  private readonly avatars = inject(AvatarService);
  readonly userId = input.required<string>();
  readonly size = input(40);
  /** When the directory does not know them (a community member, a deleted account). */
  readonly name = input<string>();

  readonly initials = computed(() => initialsOf(this.name() ?? this.people.plainName(this.userId())));
  readonly picture = computed(() => this.avatars.url(this.userId())());
}
