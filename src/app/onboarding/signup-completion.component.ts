import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { birthDateBounds, birthDateError, toLocalDateValue } from '../models/birthday.model';
import type { User } from '../models/user.model';
import type { RegistrationCompletion } from '../services/user.service';
import { UserService } from '../services/user.service';
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

export type SignupStep = 'names' | 'birthDate';

const blank = (value: string | null | undefined) => !(value ?? '').trim();

/** The steps whose field the profile misses: a step added later is asked, alone, of members who never filled it. */
export function pendingSteps(profile: Pick<User, 'firstName' | 'lastName' | 'birthDate'> | null): SignupStep[] {
  if (!profile) return [];
  const steps: SignupStep[] = [];
  if (blank(profile.firstName) || blank(profile.lastName)) steps.push('names');
  if (blank(profile.birthDate)) steps.push('birthDate');
  return steps;
}

/** « Finalise ton inscription »: shown over the app, without a way out, until the steps are done. */
@Component({
  selector: 'app-signup-completion',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IconComponent],
  template: `
    @if (steps().length) {
      <div class="screen">
        <header>
          <h1>Finalise ton inscription</h1>
          <span>{{
            steps().length > 1
              ? 'Étape ' + (index() + 1) + ' sur ' + steps().length
              : 'Une dernière chose avant de commencer.'
          }}</span>
          @if (steps().length > 1) {
            <progress [value]="index() + 1" [max]="steps().length"></progress>
          }
        </header>
        <main>
          @if (step() === 'names') {
            <section class="card">
              <h3><app-icon name="person" /> Ton prénom et ton nom</h3>
              <input
                class="field"
                placeholder="Prénom"
                aria-label="Prénom"
                autocomplete="given-name"
                [(ngModel)]="firstName"
                maxlength="255"
              />
              <input
                class="field"
                placeholder="Nom"
                aria-label="Nom"
                autocomplete="family-name"
                [(ngModel)]="lastName"
                maxlength="255"
              />
              <small class="muted"><app-icon name="group" /> C'est comme ça que tes amis te trouveront.</small>
            </section>
          } @else {
            <section class="card">
              <h3><app-icon name="redeem" /> Ta date de naissance</h3>
              <input
                class="field"
                type="date"
                aria-label="Date de naissance"
                [min]="bounds.min"
                [max]="bounds.max"
                [(ngModel)]="birthDate"
              />
              @if (birthDate && dateError()) {
                <p class="error">{{ dateError() }}</p>
              }
              <small class="muted"
                ><app-icon name="visibility_off" /> Tes amis verront le jour et le mois, jamais ton année.</small
              >
            </section>
          }
          @if (error()) {
            <p class="error">{{ error() }}</p>
          }
        </main>
        <footer class="row">
          @if (index() > 0) {
            <button class="btn btn-secondary large" (click)="index.set(index() - 1)">Retour</button>
          }
          <button class="btn btn-primary large grow" [disabled]="!valid() || busy()" (click)="next()">
            {{ last() ? 'Terminer' : 'Continuer' }}
          </button>
        </footer>
      </div>
    }
  `,
  styles: `
    .screen {
      position: fixed;
      inset: 0;
      z-index: 20000;
      display: flex;
      flex-direction: column;
      background: var(--bg-canvas);
    }
    header {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: calc(24px + var(--ion-safe-area-top, 0px)) 20px 20px;
      background: var(--brand-gradient);
      color: #fff;
      h1 {
        margin: 0;
        font-size: 28px;
        font-weight: 700;
      }
      span {
        opacity: 0.9;
      }
      progress {
        width: 100%;
        accent-color: #fff;
      }
    }
    main {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
    }
    section {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px;
      h3 {
        display: flex;
        align-items: center;
        gap: 6px;
        margin: 0;
        font-size: 17px;
        font-weight: 600;
      }
      small {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 13px;
      }
    }
    footer {
      padding: 20px 20px calc(20px + var(--ion-safe-area-bottom, 0px));
    }
  `,
})
export class SignupCompletionComponent {
  private readonly users = inject(UserService);
  private readonly people = inject(PeopleService);
  readonly bounds = birthDateBounds();
  readonly steps = signal<SignupStep[]>([]);
  readonly index = signal(0);
  readonly busy = signal(false);
  readonly error = signal('');
  firstName = '';
  lastName = '';
  // A birth date of 25 years ago to start from.
  birthDate = toLocalDateValue(new Date(new Date().getFullYear() - 25, new Date().getMonth(), new Date().getDate()));

  readonly step = computed(() => this.steps()[Math.min(this.index(), this.steps().length - 1)]);
  readonly last = computed(() => this.index() >= this.steps().length - 1);
  readonly dateError = (): string | null => birthDateError(this.birthDate);
  readonly valid = (): boolean =>
    this.step() === 'names' ? !!this.firstName.trim() && !!this.lastName.trim() : !birthDateError(this.birthDate);

  constructor() {
    // Asked once per profile load: answering updates the profile, which empties the steps.
    effect(() => {
      const me = this.people.me();
      untracked(() => {
        const steps = pendingSteps(me);
        if (steps.length && !this.steps().length) {
          this.firstName = me?.firstName ?? '';
          this.lastName = me?.lastName ?? '';
        }
        this.steps.set(steps);
        this.index.set(0);
      });
    });
  }

  async next(): Promise<void> {
    if (!this.last()) {
      this.index.update((i) => i + 1);
      return;
    }
    this.busy.set(true);
    this.error.set('');
    const steps = this.steps();
    const completion: RegistrationCompletion = {};
    if (steps.includes('names'))
      Object.assign(completion, { firstName: this.firstName.trim(), lastName: this.lastName.trim() });
    if (steps.includes('birthDate')) completion.birthDate = this.birthDate;
    try {
      await firstValueFrom(this.users.completeRegistration(completion));
    } catch {
      this.error.set("Ça n'a pas pu être enregistré. Réessayez dans un instant.");
    } finally {
      this.busy.set(false);
    }
  }
}
