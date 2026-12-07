import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { formatCents } from '../core/ui/money';
import type { Expense, Ledger, Transfer } from '../models/expense.model';
import { EventService } from '../services/event.service';
import { ExpenseService } from '../services/expense.service';
import { AvatarComponent } from '../ui/avatar.component';
import { EmptyStateComponent } from '../ui/empty-state.component';
/** An event's shared costs: the total, who is owed or owes, the transfers that settle it, every expense. */
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

import { ExpenseFormComponent } from './expense-form.component';

@Component({
  selector: 'app-expenses',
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
    IonItem,
    IonItemOption,
    IonItemOptions,
    IonItemSliding,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    IonTitle,
    IonToolbar,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/calendar" /></ion-buttons>
        <ion-title>Dépenses</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="add()" [disabled]="!members().length" aria-label="Ajouter une dépense">
            <app-icon slot="icon-only" name="add" />
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="load($any($event))"><ion-refresher-content /></ion-refresher>
      @if (ledger(); as ledger) {
        <div class="total">
          <small class="muted">Total dépensé</small>
          <strong>{{ money(ledger.totalCents) }}</strong>
        </div>

        @if (ledger.balances.length) {
          <p class="section-title">Soldes</p>
          <div class="card list">
            @for (balance of ledger.balances; track balance.userId) {
              <div class="row item">
                <app-avatar [userId]="balance.userId" />
                <span class="grow">
                  <strong>{{ people.name(balance.userId) }}</strong>
                  <small class="muted">{{ balance.netCents >= 0 ? 'doit recevoir' : 'doit' }}</small>
                </span>
                <strong [class.plus]="balance.netCents >= 0" [class.minus]="balance.netCents < 0">{{
                  money(abs(balance.netCents))
                }}</strong>
              </div>
            }
          </div>
        }

        @if (ledger.transfers.length) {
          <p class="section-title">Pour équilibrer</p>
          <div class="card list">
            @for (transfer of ledger.transfers; track $index) {
              <div class="item stack-xs">
                <div class="row">
                  <app-avatar [userId]="transfer.fromUserId" [size]="28" />
                  <app-icon name="arrow_forward" class="muted" />
                  <app-avatar [userId]="transfer.toUserId" [size]="28" />
                  <span class="grow small"
                    >{{ people.name(transfer.fromUserId) }} → {{ people.name(transfer.toUserId) }}</span
                  >
                  <strong>{{ money(transfer.amountCents) }}</strong>
                </div>
                @if (transfer.fromUserId === people.myId() || transfer.toUserId === people.myId()) {
                  <button class="btn btn-secondary settle" [disabled]="busy()" (click)="settle(transfer)">
                    <app-icon name="check_circle" /> Marquer comme remboursé
                  </button>
                }
              </div>
            }
          </div>
          <p class="footer">Le moins de virements possible pour que tout le monde soit quitte.</p>
        }

        <p class="section-title">Dépenses</p>
        <div class="card list">
          @for (expense of sorted(); track expense.id) {
            <ion-item-sliding [disabled]="!canDelete(expense)">
              <ion-item lines="full">
                <app-icon
                  slot="start"
                  [name]="expense.kind === 'SETTLEMENT' ? 'swap_horiz' : 'shopping_cart.fill'"
                  [class]="expense.kind === 'SETTLEMENT' ? 'plus' : 'orange'"
                />
                <span class="grow expense">
                  <strong>{{ expense.kind === 'SETTLEMENT' ? 'Remboursement' : expense.title }}</strong>
                  <small class="muted">{{ subtitle(expense) }}</small>
                </span>
                <strong slot="end">{{ money(expense.amountCents) }}</strong>
              </ion-item>
              <ion-item-options side="end">
                <ion-item-option color="danger" (click)="remove(expense)">Supprimer</ion-item-option>
              </ion-item-options>
            </ion-item-sliding>
          } @empty {
            <p class="muted item">Aucune dépense pour l'instant.</p>
          }
        </div>
      } @else if (failed()) {
        <app-empty title="Dépenses indisponibles" icon="payments" message="Réessayez dans un instant." />
      } @else {
        <div class="loading"><ion-spinner /></div>
      }
    </ion-content>
  `,
  styles: `
    .total {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 16px 20px 0;
      strong {
        font-size: 34px;
        font-weight: 700;
      }
    }
    .section-title {
      margin-top: 24px;
    }
    .list {
      margin: 0 16px;
      overflow: hidden;
    }
    .item {
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      .grow {
        display: flex;
        flex-direction: column;
      }
    }
    .stack-xs {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .settle {
      align-self: flex-start;
      font-size: 12px;
    }
    .small {
      font-size: 15px;
    }
    small {
      font-size: 12px;
    }
    .plus {
      color: var(--success);
    }
    .minus {
      color: var(--danger);
    }
    .orange {
      color: var(--brand-orange);
    }
    ion-item app-icon[slot='start'] {
      font-size: 22px;
      margin-inline-end: 12px;
    }
    .expense {
      display: flex;
      flex-direction: column;
      padding: 8px 0;
    }
    .footer {
      margin: 8px 20px;
      font-size: 13px;
      color: var(--ink-2);
    }
    .loading {
      display: grid;
      place-items: center;
      padding-top: 40px;
    }
  `,
})
export class ExpensesPage {
  private readonly expenses = inject(ExpenseService);
  private readonly events = inject(EventService);
  private readonly modals = inject(ModalController);
  private readonly alerts = inject(AlertController);
  readonly people = inject(PeopleService);
  /** The route's `:id`: the event's. */
  readonly id = input.required<string>();

  readonly ledger = signal<Ledger | null>(null);
  readonly list = signal<Expense[]>([]);
  readonly members = signal<string[]>([]);
  readonly failed = signal(false);
  readonly busy = signal(false);
  readonly sorted = computed(() =>
    [...this.list()].sort((a, b) => new Date(b.spentAt).getTime() - new Date(a.spentAt).getTime()),
  );
  readonly money = formatCents;
  readonly abs = Math.abs;

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.load());
    });
  }

  async load(refresher?: { target: { complete(): void } }): Promise<void> {
    try {
      const [ledger, list, participants] = await Promise.all([
        firstValueFrom(this.expenses.ledger(this.id())),
        firstValueFrom(this.expenses.list(this.id())),
        firstValueFrom(this.events.getParticipants(this.id())).catch(() => null),
      ]);
      this.ledger.set(ledger);
      this.list.set(list);
      this.members.set(participants?.participantIds ?? []);
      this.failed.set(false);
    } catch {
      this.failed.set(true);
    }
    refresher?.target.complete();
  }

  canDelete(expense: Expense): boolean {
    return expense.createdBy === this.people.myId() || expense.paidBy === this.people.myId();
  }

  subtitle(expense: Expense): string {
    if (expense.kind === 'SETTLEMENT') {
      const to = Object.keys(expense.owedCents ?? {})[0];
      return `${this.people.name(expense.paidBy)} → ${to ? this.people.name(to) : ''}`;
    }
    return `Payé par ${this.people.name(expense.paidBy)}`;
  }

  async add(): Promise<void> {
    const modal = await this.modals.create({
      component: ExpenseFormComponent,
      componentProps: { eventId: this.id(), members: this.members() },
    });
    await modal.present();
    if ((await modal.onWillDismiss()).data) await this.load();
  }

  async settle(transfer: Transfer): Promise<void> {
    await this.run(() =>
      firstValueFrom(this.expenses.settle(this.id(), transfer.fromUserId, transfer.toUserId, transfer.amountCents)),
    );
  }

  async remove(expense: Expense): Promise<void> {
    await this.run(() => firstValueFrom(this.expenses.delete(this.id(), expense.id)));
  }

  private async run(action: () => Promise<unknown>): Promise<void> {
    this.busy.set(true);
    try {
      await action();
      await this.load();
    } catch {
      const alert = await this.alerts.create({
        header: 'Oups',
        message: "Ça n'a pas marché, réessayez.",
        buttons: ['OK'],
      });
      await alert.present();
    } finally {
      this.busy.set(false);
    }
  }
}
