import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';

import { CallOverlayComponent } from '../calls/call-overlay.component';
import { SignupCompletionComponent } from '../onboarding/signup-completion.component';
import { CallService } from '../services/call.service';
import { ChatService } from '../services/chat.service';
import { NotificationCenterService } from '../services/notification-center.service';
import { NotificationService } from '../services/notification.service';
import { ThemeService } from '../services/theme.service';
import { AvatarComponent } from '../ui/avatar.component';
import { CelebrationComponent } from '../ui/celebration.component';
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

/**
 * The five tabs, under Wely's own bar: the selected tab in the brand colour under a small
 * gradient bar, the profile tab as the user's avatar with the unread count. Built once signed
 * in, so it starts what the session needs: who is who, notifications, the chat stream, the theme.
 */
@Component({
  selector: 'app-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: 'tabs.page.html',
  styleUrls: ['tabs.page.scss'],
  imports: [
    AvatarComponent,
    CallOverlayComponent,
    CelebrationComponent,
    IconComponent,
    IonLabel,
    IonTabBar,
    IonTabButton,
    IonTabs,
    SignupCompletionComponent,
  ],
})
export class TabsPage {
  readonly people = inject(PeopleService);
  readonly notifications = inject(NotificationCenterService);
  /** The tab on screen, for its filled icon. */
  readonly current = signal('calendar');

  constructor() {
    this.people.load().catch(() => undefined);
    this.notifications.start();
    // A live notification shows a few seconds at the top, as wely-ios' banner.
    const toasts = inject(NotificationService);
    this.notifications.events$.pipe(takeUntilDestroyed()).subscribe((n) => toasts.showNotification(n));
    inject(ChatService).initializeStream();
    inject(CallService).listen();
    inject(ThemeService).sync();
  }
}
