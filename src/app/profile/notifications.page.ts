import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonRefresher,
  IonRefresherContent,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import type { AppNotification, NotificationType } from '../models/notification.model';
import { groupByDay, relativeTime } from '../models/notification.model';
import { NotificationCenterService } from '../services/notification-center.service';
import { AvatarComponent } from '../ui/avatar.component';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';

const ICONS: Record<NotificationType, string> = {
  CALL_INCOMING: 'call.fill',
  CALL_MISSED: 'call.fill',
  MESSAGE: 'chat_bubble.fill',
  EVENT_DATE_FIXED: 'calendar_today.fill',
  EVENT_MOVED: 'calendar_today.fill',
  FRIEND_REQUEST: 'person_add.fill',
  FRIEND_ACCEPTED: 'person.fill',
  BIRTHDAY_TODAY: 'redeem.fill',
  FRIEND_BIRTHDAY: 'redeem.fill',
  BIRTHDAY_SURPRISE_PROPOSAL: 'auto_awesome.fill',
  BIRTHDAY_SURPRISE_CREATED: 'auto_awesome.fill',
  REUNION_NUDGE: 'waving_hand.fill',
  FRIENDSHIP_ANNIVERSARY: 'star.fill',
  CLOSENESS_UPGRADED: 'favorite.fill',
};

/** The notification center, by day; a tap marks it read and opens what it is about. */
@Component({
  selector: 'app-notifications',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AvatarComponent,
    EmptyStateComponent,
    IonBackButton,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IconComponent,
    IonInfiniteScroll,
    IonInfiniteScrollContent,
    IonRefresher,
    IonRefresherContent,
    IonTitle,
    IonToolbar,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/profile" /></ion-buttons>
        <ion-title>Notifications</ion-title>
        @if (center.unreadCount() > 0) {
          <ion-buttons slot="end"><ion-button (click)="center.markAllRead()">Tout lire</ion-button></ion-buttons>
        }
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refresh($any($event))"><ion-refresher-content /></ion-refresher>
      @for (day of days(); track day.label) {
        <p class="section-title">{{ day.label }}</p>
        <div class="card list">
          @for (n of day.items; track n.id) {
            <button class="row item" (click)="open(n)">
              <span class="face">
                @if (n.actorId) {
                  <app-avatar [userId]="n.actorId" [size]="42" />
                } @else {
                  <span class="disc"></span>
                }
                <span class="kind"><app-icon [name]="icon(n)" /></span>
              </span>
              <span class="grow">
                <span [class.unread]="!n.readAt">{{ n.title }}</span>
                @if (n.body) {
                  <small class="muted body">{{ n.body }}</small>
                }
                <small class="muted">{{ ago(n) }}</small>
              </span>
              @if (!n.readAt) {
                <span class="dot" aria-label="Non lue"></span>
              }
            </button>
          }
        </div>
      } @empty {
        <app-empty
          title="Aucune notification"
          icon="notifications_off"
          message="Les demandes d'amis, messages et changements de date arrivent ici."
        />
      }
      <ion-infinite-scroll [disabled]="!center.hasMore()" (ionInfinite)="more($any($event))">
        <ion-infinite-scroll-content />
      </ion-infinite-scroll>
    </ion-content>
  `,
  styles: `
    .item {
      align-items: flex-start;
    }
    .face {
      position: relative;
      flex: none;
    }
    .disc {
      display: block;
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: var(--brand-gradient);
    }
    .kind {
      position: absolute;
      right: -4px;
      bottom: -4px;
      display: grid;
      place-items: center;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: var(--brand-blue);
      box-shadow: 0 0 0 2px var(--bg-card);
      color: #fff;
      font-size: 10px;
    }
    .unread {
      font-weight: 600;
    }
    .body {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .dot {
      flex: none;
      width: 9px;
      height: 9px;
      margin-top: 6px;
      border-radius: 50%;
      background: var(--brand-blue);
    }
  `,
})
export class NotificationsPage {
  readonly center = inject(NotificationCenterService);
  private readonly nav = inject(NavService);
  readonly days = computed(() => groupByDay(this.center.notifications(), new Date()));
  readonly icon = (n: AppNotification): string => ICONS[n.type] ?? 'notifications.fill';
  readonly ago = (n: AppNotification): string => relativeTime(new Date(n.createdAt), new Date());

  ionViewWillEnter(): void {
    this.center.refresh();
  }

  refresh(refresher: { target: { complete(): void } }): void {
    this.center.refresh();
    setTimeout(() => refresher.target.complete(), 500);
  }

  more(event: { target: { complete(): void } }): void {
    this.center.loadMore();
    setTimeout(() => event.target.complete(), 500);
  }

  open(n: AppNotification): void {
    if (n.groupKey) this.center.markGroupRead(n.groupKey);
    else this.center.markRead([n.id]);
    this.nav.openLink(n.link);
  }
}
