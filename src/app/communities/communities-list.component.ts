import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ActionSheetController, AlertController, IonSearchbar, ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import type { Community } from '../models/community.model';
import { invitationTokenIn } from '../models/community.model';
import { CommunityService } from '../services/community.service';
import { IconComponent } from '../ui/icon.component';
import { NavService } from '../ui/nav.service';

import { CommunityBadgeComponent } from './community-badge.component';
import { CommunityFormComponent } from './community-form.component';

/** « 12 membres · 2 amis · Admin ». */
export function communityLine(c: Pick<Community, 'memberCount' | 'friendMemberCount' | 'role'>): string {
  const parts = [`${c.memberCount} membre${c.memberCount > 1 ? 's' : ''}`];
  if (c.friendMemberCount > 0) parts.push(`${c.friendMemberCount} ami${c.friendMemberCount > 1 ? 's' : ''}`);
  if (c.role === 'ADMIN') parts.push('Admin');
  return parts.join(' · ');
}

/** My communities, and public ones to discover. */
@Component({
  selector: 'app-communities-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommunityBadgeComponent, IconComponent, IonSearchbar, NgTemplateOutlet],
  template: `
    <ion-searchbar placeholder="Chercher une communauté" (ionInput)="query.set($any($event.target).value ?? '')" />
    @if (!query().trim()) {
      <p class="section-title">Mes communautés</p>
      <div class="card list">
        @for (c of mine(); track c.communityId) {
          <ng-container *ngTemplateOutlet="row; context: { $implicit: c }" />
        } @empty {
          @if (loaded()) {
            <p class="muted item">Vous n'êtes membre d'aucune communauté.</p>
          }
        }
      </div>
    }
    <p class="section-title">{{ query().trim() ? 'Résultats' : 'À découvrir' }}</p>
    <div class="card list">
      @for (c of others(); track c.communityId) {
        <ng-container *ngTemplateOutlet="row; context: { $implicit: c }" />
      } @empty {
        @if (loaded()) {
          <p class="muted item">Aucune communauté publique à proposer.</p>
        }
      }
    </div>

    <ng-template #row let-c>
      <button class="row item" (click)="nav.open('community', c.communityId)">
        <app-community-badge [community]="c" />
        <span class="grow">
          <strong class="ellipsis">
            {{ c.name }}
            @if (c.visibility === 'PRIVATE') {
              <app-icon name="lock.fill" class="muted lock" />
            }
          </strong>
          <small class="muted ellipsis">{{ line(c) }}</small>
        </span>
        <app-icon name="chevron_right" class="faint" />
      </button>
    </ng-template>
  `,
  styles: `
    .lock {
      font-size: 11px;
    }
  `,
})
export class CommunitiesListComponent {
  private readonly communities = inject(CommunityService);
  private readonly modals = inject(ModalController);
  private readonly sheets = inject(ActionSheetController);
  private readonly alerts = inject(AlertController);
  readonly nav = inject(NavService);
  readonly query = signal('');
  readonly mine = signal<Community[]>([]);
  readonly discover = signal<Community[]>([]);
  readonly loaded = signal(false);
  readonly others = computed(() => this.discover().filter((c) => !c.role));
  readonly line = communityLine;

  constructor() {
    this.load();
    let timer: ReturnType<typeof setTimeout>;
    effect(() => {
      const q = this.query().trim();
      clearTimeout(timer);
      timer = setTimeout(async () => {
        this.discover.set(await firstValueFrom(this.communities.discover(q || undefined)).catch(() => this.discover()));
      }, 300);
    });
  }

  async load(): Promise<void> {
    const [mine, discover] = await Promise.all([
      firstValueFrom(this.communities.mine()).catch(() => this.mine()),
      firstValueFrom(this.communities.discover(this.query().trim() || undefined)).catch(() => this.discover()),
    ]);
    this.mine.set(mine);
    this.discover.set(discover);
    this.loaded.set(true);
  }

  /** « + »: create one, or open an invitation link. */
  async menu(): Promise<void> {
    const sheet = await this.sheets.create({
      buttons: [
        { text: 'Créer une communauté', icon: 'add', handler: () => this.create() },
        { text: "J'ai un lien d'invitation", icon: 'link-outline', handler: () => this.openLink() },
        { text: 'Annuler', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async create(): Promise<void> {
    const modal = await this.modals.create({ component: CommunityFormComponent });
    await modal.present();
    const created = (await modal.onWillDismiss<Community>()).data;
    if (created) {
      await this.load();
      this.nav.open('community', created.communityId);
    }
  }

  private async openLink(): Promise<void> {
    const alert = await this.alerts.create({
      header: 'Invitation',
      inputs: [{ name: 'link', placeholder: "Lien d'invitation" }],
      buttons: [
        { text: 'Fermer', role: 'cancel' },
        {
          text: "Ouvrir l'invitation",
          handler: ({ link }: { link: string }) => {
            const token = invitationTokenIn(link);
            if (!token) return false;
            this.nav.open('invitation', token);
            return true;
          },
        },
      ],
    });
    await alert.present();
  }
}
