import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { AvatarComponent } from './avatar.component';

/** Up to `limit` overlapping avatars and « +N ». */
@Component({
  selector: 'app-avatar-stack',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent],
  template: `
    @for (id of shown(); track id) {
      <app-avatar [userId]="id" [size]="size()" [style.margin-inline-start.px]="$first ? 0 : -size() * 0.3" />
    }
    @if (userIds().length > limit()) {
      <span
        class="more"
        [style.width.px]="size()"
        [style.height.px]="size()"
        [style.margin-inline-start.px]="-size() * 0.3"
      >
        +{{ userIds().length - limit() }}
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
    }
    app-avatar,
    .more {
      box-shadow: 0 0 0 2px var(--bg-card);
    }
    .more {
      display: inline-grid;
      place-items: center;
      border-radius: 50%;
      background: var(--bg-subtle);
      color: var(--ink-2);
      font-size: 11px;
      font-weight: 700;
    }
  `,
})
export class AvatarStackComponent {
  readonly userIds = input.required<string[]>();
  readonly limit = input(5);
  readonly size = input(28);
  readonly shown = computed(() => this.userIds().slice(0, this.limit()));
}
