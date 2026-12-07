import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { AvatarComponent } from './avatar.component';

/**
 * wely-web's profile card on phones: a gradient banner, the picture as a rounded square in a
 * gradient ring across its edge, the name and a line; actions and chips come as content.
 */
@Component({
  selector: 'app-profile-hero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent],
  template: `
    <div class="banner"></div>
    <div class="ring">
      <ng-content select="[picture]" />
      <app-avatar class="squircle" [userId]="userId()" [name]="name()" [size]="112" />
    </div>
    <h1>{{ name() }}</h1>
    @if (subtitle()) {
      <p class="sub">{{ subtitle() }}</p>
    }
    <div class="content"><ng-content /></div>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      margin: 12px 16px 8px;
      padding-bottom: 24px;
      overflow: hidden;
      border-radius: 28px;
      background: var(--bg-card);
      box-shadow: var(--card-shadow);
      text-align: center;
    }
    .banner {
      align-self: stretch;
      height: 132px;
      background: var(--accent-gradient);
    }
    .ring {
      position: relative;
      margin-top: -64px;
      padding: 4px;
      border-radius: 36px;
      background: var(--accent-gradient);
    }
    .squircle {
      border-radius: 32px;
      box-shadow: 0 0 0 4px var(--bg-card);
    }
    h1 {
      margin: 18px 16px 0;
      font-size: 28px;
      font-weight: 600;
      letter-spacing: -0.02em;
    }
    .sub {
      margin: 6px 16px 0;
      color: var(--ink-2);
      font-size: 15px;
    }
    .content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      margin-top: 14px;
      padding: 0 16px;
    }
  `,
})
export class ProfileHeroComponent {
  readonly userId = input.required<string>();
  readonly name = input.required<string>();
  readonly subtitle = input<string>();
}
