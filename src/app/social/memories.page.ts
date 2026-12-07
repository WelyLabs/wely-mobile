import { NgTemplateOutlet } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { eventTint } from '../core/ui/event-tint';
import type { FriendshipMemories, MemoryEvent } from '../models/friendship-insights.model';
import {
  isFriendshipAnniversary,
  longDateLabel,
  memoriesHeading,
  parseInstant,
} from '../models/friendship-insights.model';
import { CLOSENESS_LABELS } from '../models/friendship.model';
import { FriendshipInsightsService } from '../services/friendship-insights.service';
import { AvatarComponent } from '../ui/avatar.component';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { coverUrl, eventSymbol } from '../ui/event-cover.component';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';
import { PeopleService } from '../ui/people.service';

const SHORT = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

/** « 1 an d'amitié avec Léa »: how long, how many outings, the first and the last, the best ones. */
@Component({
  selector: 'app-memories',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AvatarComponent,
    EmptyStateComponent,
    IonBackButton,
    IonButtons,
    IonContent,
    IonHeader,
    IconComponent,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    IonTitle,
    IonToolbar,
    NgTemplateOutlet,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/social" /></ion-buttons>
        <ion-title>Vos souvenirs</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <ion-refresher slot="fixed" (ionRefresh)="load($any($event))"><ion-refresher-content /></ion-refresher>
      @if (memories(); as m) {
        <div class="page">
          <section class="hero" [class.party]="anniversary()">
            <div class="faces">
              @if (people.myId(); as me) {
                <app-avatar [userId]="me" [size]="64" />
              }
              <app-avatar [userId]="m.friendId" [name]="m.name" [size]="64" />
            </div>
            @if (anniversary()) {
              <strong class="small">Joyeux anniversaire d'amitié ! 💛</strong>
            }
            <h1>{{ heading() }}</h1>
            @if (since()) {
              <span class="small">Amis depuis {{ since() }}</span>
            }
            <span class="pill">{{ labels[m.closeness] }}</span>
          </section>

          <section class="card stats">
            <span
              ><strong>{{ m.sharedCount }}</strong
              ><small>{{ m.sharedCount === 1 ? 'sortie ensemble' : 'sorties ensemble' }}</small></span
            >
            <i></i>
            <span
              ><strong>{{ m.days }}</strong
              ><small>{{ m.days === 1 ? "jour d'amitié" : "jours d'amitié" }}</small></span
            >
          </section>

          @if (m.first) {
            <ng-container *ngTemplateOutlet="milestone; context: { $implicit: m.first, label: 'Première sortie' }" />
          }
          @if (m.last && m.last.eventId !== m.first?.eventId) {
            <ng-container *ngTemplateOutlet="milestone; context: { $implicit: m.last, label: 'Dernière sortie' }" />
          }

          @if (m.highlights.length) {
            <h3>Moments forts</h3>
            <div class="tiles">
              @for (event of m.highlights; track event.eventId) {
                <button class="tile" [style.background]="tint(event)" (click)="nav.event(event.eventId)">
                  @if (cover(event); as src) {
                    <img [src]="src" alt="" />
                  } @else {
                    <app-icon [name]="symbol(event)" />
                  }
                  <span>
                    <strong>{{ event.title }}</strong>
                    <small>{{ short(event) }}</small>
                  </span>
                </button>
              }
            </div>
          }

          @if (m.sharedCount === 0) {
            <p class="muted center">Pas encore de sortie ensemble sur Wely. La première est à un clic.</p>
          }
        </div>
      } @else if (error()) {
        <app-empty title="Souvenirs indisponibles" icon="heart_broken" [message]="error()" />
      } @else {
        <div class="loading"><ion-spinner /></div>
      }

      <ng-template #milestone let-event let-label="label">
        <button class="card row milestone" (click)="nav.event(event.eventId)">
          <span class="date">
            <strong>{{ day(event) }}</strong>
            <small>{{ month(event) }}</small>
          </span>
          <span class="grow">
            <small class="muted label">{{ label }}</small>
            <strong>{{ event.title }}</strong>
          </span>
          <app-icon name="chevron_right" class="faint" />
        </button>
      </ng-template>
    </ion-content>
  `,
  styles: `
    .page {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .hero {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 22px 16px;
      border-radius: 20px;
      background: var(--brand-gradient);
      color: #fff;
      text-align: center;
      box-shadow: 0 5px 14px color-mix(in srgb, var(--brand-orange) 15%, transparent);
      &.party {
        box-shadow: 0 5px 14px color-mix(in srgb, var(--brand-orange) 30%, transparent);
      }
      h1 {
        margin: 0;
        font-size: 22px;
        font-weight: 700;
      }
      .small {
        font-size: 15px;
        opacity: 0.92;
      }
    }
    .faces {
      display: flex;
      app-avatar {
        box-shadow: 0 0 0 3px #fff;
      }
      app-avatar + app-avatar {
        margin-inline-start: -14px;
      }
    }
    .pill {
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.22);
      font-size: 12px;
      font-weight: 600;
    }
    .stats {
      display: flex;
      align-items: center;
      padding: 12px 0;
      span {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
      }
      strong {
        font-size: 22px;
        background: var(--brand-gradient-x);
        -webkit-background-clip: text;
        background-clip: text;
        color: transparent;
      }
      small {
        font-size: 12px;
        color: var(--ink-2);
      }
      i {
        width: 1px;
        height: 36px;
        background: var(--border);
      }
    }
    .milestone {
      width: 100%;
      margin-top: -12px;
      padding: 12px;
      color: var(--ink);
      font: inherit;
      text-align: start;
      .grow {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .label {
        font-size: 12px;
        font-weight: 600;
        text-transform: uppercase;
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
    h3 {
      margin: 0 0 -8px;
      font-size: 17px;
      font-weight: 600;
    }
    .tiles {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .tile {
      position: relative;
      height: 130px;
      padding: 0;
      border: 0;
      border-radius: 14px;
      overflow: hidden;
      color: #fff;
      font: inherit;
      text-align: start;
      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      app-icon {
        position: absolute;
        top: 10px;
        right: 10px;
        font-size: 30px;
        color: rgba(255, 255, 255, 0.35);
      }
      span {
        position: absolute;
        inset: auto 0 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
        padding: 30px 10px 10px;
        background: linear-gradient(transparent, rgba(0, 0, 0, 0.55));
      }
      strong {
        font-size: 15px;
      }
      small {
        font-size: 11px;
        opacity: 0.9;
      }
    }
    .center {
      text-align: center;
    }
    .loading {
      display: grid;
      place-items: center;
      padding-top: 60px;
    }
  `,
})
export class MemoriesPage {
  private readonly insights = inject(FriendshipInsightsService);
  readonly people = inject(PeopleService);
  readonly nav = inject(NavService);
  /** The route's `:id`: the friend's. */
  readonly id = input.required<string>();
  readonly memories = signal<FriendshipMemories | null>(null);
  readonly error = signal('');
  readonly labels = CLOSENESS_LABELS;

  readonly heading = computed(() => (this.memories() ? memoriesHeading(this.memories()!) : ''));
  readonly anniversary = computed(
    () => !!this.memories() && isFriendshipAnniversary(this.memories()!.since, this.memories()!.years),
  );
  readonly since = computed(() => {
    const date = parseInstant(this.memories()?.since);
    return date ? longDateLabel(date) : null;
  });

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.load());
    });
  }

  async load(refresher?: { target: { complete(): void } }): Promise<void> {
    try {
      this.memories.set(await firstValueFrom(this.insights.getMemories(this.id())));
    } catch (error) {
      if (!this.memories()) {
        this.error.set(
          error instanceof HttpErrorResponse && error.status === 404
            ? "Ces souvenirs ne se partagent qu'entre amis."
            : "Les souvenirs n'ont pas pu être chargés.",
        );
      }
    }
    refresher?.target.complete();
  }

  tint(event: MemoryEvent): string {
    return eventTint(event.eventId);
  }

  cover(event: MemoryEvent): string | null {
    return coverUrl(event.imageUrl);
  }

  symbol(event: MemoryEvent): string {
    return eventSymbol(event.title);
  }

  day(event: MemoryEvent): string {
    return String(new Date(event.startDate).getDate());
  }

  month(event: MemoryEvent): string {
    return MONTH.format(new Date(event.startDate)).replace('.', '').toUpperCase();
  }

  short(event: MemoryEvent): string {
    return SHORT.format(new Date(event.startDate));
  }
}
