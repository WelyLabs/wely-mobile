import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { NotificationCenterService } from '../services/notification-center.service';

/** A bell with the unread count, opening the notification center on this tab. */
import { IconComponent } from './icon.component';
import { NavService } from './nav.service';

@Component({
  selector: 'app-notification-bell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <button (click)="nav.open('notifications')" [attr.aria-label]="label()">
      <app-icon [name]="center.unreadCount() > 0 ? 'notifications.fill' : 'notifications'" />
      @if (center.unreadCount() > 0) {
        <span class="badge">{{ center.unreadCount() > 9 ? '9+' : center.unreadCount() }}</span>
      }
    </button>
  `,
  styles: `
    button {
      position: relative;
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      color: var(--ink);
      font-size: 22px;
    }
    .badge {
      position: absolute;
      top: 4px;
      right: 2px;
      min-width: 16px;
      height: 16px;
      font-size: 10px;
    }
  `,
})
export class NotificationBellComponent {
  readonly center = inject(NotificationCenterService);
  readonly nav = inject(NavService);
  readonly label = (): string =>
    this.center.unreadCount() > 0 ? `Notifications, ${this.center.unreadCount()} non lues` : 'Notifications';
}
