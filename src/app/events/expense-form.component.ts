import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { parseEuros } from '../core/ui/money';
import type { ExpenseShare, SplitMode } from '../models/expense.model';
import { ExpenseService } from '../services/expense.service';
import { AvatarComponent } from '../ui/avatar.component';
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

/** How an expense splits, or null when it does not add up. */
export function expenseShares(
  split: SplitMode,
  people: string[],
  values: Record<string, string>,
  totalCents: number | null,
): ExpenseShare[] | null {
  if (!people.length) return null;
  if (split === 'EQUAL') return people.map((userId) => ({ userId, value: 1 }));
  if (split === 'SHARES') {
    const parts = people.map((userId) => ({ userId, value: Number.parseInt(values[userId] || '1', 10) }));
    return parts.every((p) => p.value >= 0) && parts.some((p) => p.value > 0) ? parts : null;
  }
  const parts = people.map((userId) => ({ userId, value: parseEuros(values[userId] ?? '') ?? 0 }));
  return parts.reduce((sum, p) => sum + p.value, 0) === totalCents ? parts : null;
}

/** Adds an expense: what, how much, who paid, and how it splits. Dismisses with true once saved. */
@Component({
  selector: 'app-expense-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    AvatarComponent,
    FormsModule,
    IonButton,
    IonButtons,
    IonContent,
    IonHeader,
    IconComponent,
    IonSegment,
    IonSegmentButton,
    IonTitle,
    IonToolbar,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-button (click)="modals.dismiss()">Annuler</ion-button></ion-buttons>
        <ion-title>Nouvelle dépense</ion-title>
        <ion-buttons slot="end">
          <ion-button strong [disabled]="!valid() || busy()" (click)="save()">Ajouter</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="stack">
        <input
          class="field"
          placeholder="Quoi (ex. Courses, Essence…)"
          aria-label="Quoi"
          [ngModel]="title()"
          (ngModelChange)="title.set($event)"
        />
        <input
          class="field"
          placeholder="Montant en €"
          aria-label="Montant en euros"
          inputmode="decimal"
          [ngModel]="amount()"
          (ngModelChange)="amount.set($event)"
        />
        <label class="muted small">
          Payé par
          <select class="field" [ngModel]="paidBy()" (ngModelChange)="paidBy.set($event)">
            @for (id of members(); track id) {
              <option [value]="id">{{ people.name(id) }}</option>
            }
          </select>
        </label>

        <p class="section-title">Pour qui</p>
        <ion-segment [value]="split()" (ionChange)="split.set($any($event.detail.value))">
          <ion-segment-button value="EQUAL">Égal</ion-segment-button>
          <ion-segment-button value="SHARES">Parts</ion-segment-button>
          <ion-segment-button value="EXACT">Montants</ion-segment-button>
        </ion-segment>
        <div class="card list">
          @for (id of members(); track id) {
            <div class="row item">
              <button
                class="check"
                (click)="toggle(id)"
                [attr.aria-pressed]="included().has(id)"
                [attr.aria-label]="people.name(id)"
              >
                <app-icon
                  [name]="included().has(id) ? 'check_circle.fill' : 'radio_button_unchecked'"
                  [class.on]="included().has(id)"
                />
              </button>
              <app-avatar [userId]="id" [size]="28" />
              <span class="grow">{{ people.name(id) }}</span>
              @if (split() !== 'EQUAL' && included().has(id)) {
                <input
                  class="field value"
                  [attr.aria-label]="'Part de ' + people.name(id)"
                  [placeholder]="split() === 'SHARES' ? '1' : '0,00'"
                  [attr.inputmode]="split() === 'SHARES' ? 'numeric' : 'decimal'"
                  [value]="values()[id] ?? ''"
                  (input)="setValue(id, $any($event.target).value)"
                />
              }
            </div>
          }
        </div>
        @if (split() === 'EXACT') {
          <p class="muted small">La somme des montants doit égaler le total.</p>
        } @else if (split() === 'SHARES') {
          <p class="muted small">Ex. 2 pour quelqu'un qui compte double.</p>
        }
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </div>
    </ion-content>
  `,
  styles: `
    .small {
      margin: 0 4px;
      font-size: 13px;
    }
    .section-title {
      margin: 8px 4px 0;
    }
    .list {
      overflow: hidden;
    }
    .item {
      padding: 8px 14px;
      border-bottom: 1px solid var(--border);
    }
    .check {
      padding: 0;
      border: 0;
      background: none;
      font-size: 22px;
      color: var(--ink-3);
      .on {
        color: var(--brand-blue);
      }
    }
    .value {
      width: 80px;
      padding: 6px 8px;
      text-align: end;
    }
  `,
})
export class ExpenseFormComponent implements OnInit {
  readonly modals = inject(ModalController);
  readonly people = inject(PeopleService);
  private readonly expenses = inject(ExpenseService);
  readonly eventId = input.required<string>();
  readonly members = input<string[]>([]);

  readonly title = signal('');
  readonly amount = signal('');
  readonly paidBy = signal('');
  readonly split = signal<SplitMode>('EQUAL');
  readonly included = signal(new Set<string>());
  readonly values = signal<Record<string, string>>({});
  readonly busy = signal(false);
  readonly error = signal('');

  readonly cents = computed(() => parseEuros(this.amount()));
  readonly shares = computed(() =>
    expenseShares(
      this.split(),
      this.members().filter((id) => this.included().has(id)),
      this.values(),
      this.cents(),
    ),
  );
  readonly valid = computed(() => !!this.title().trim() && !!this.cents() && !!this.shares() && !!this.paidBy());

  ngOnInit(): void {
    const me = this.people.myId();
    this.paidBy.set(me && this.members().includes(me) ? me : (this.members()[0] ?? ''));
    this.included.set(new Set(this.members()));
  }

  toggle(id: string): void {
    const next = new Set(this.included());
    if (!next.delete(id)) next.add(id);
    this.included.set(next);
  }

  setValue(id: string, value: string): void {
    this.values.update((values) => ({ ...values, [id]: value }));
  }

  async save(): Promise<void> {
    this.busy.set(true);
    try {
      await firstValueFrom(
        this.expenses.add(this.eventId(), {
          title: this.title().trim(),
          amountCents: this.cents()!,
          paidBy: this.paidBy(),
          split: this.split(),
          shares: this.shares()!,
        }),
      );
      this.modals.dismiss(true);
    } catch {
      this.error.set("La dépense n'a pas pu être ajoutée.");
      this.busy.set(false);
    }
  }
}
