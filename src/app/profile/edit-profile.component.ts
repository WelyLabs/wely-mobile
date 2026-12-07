import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { birthDateBounds, birthDateError } from '../models/birthday.model';
import type { User } from '../models/user.model';
import { UserService } from '../services/user.service';

/** Name, pseudo and birth date. */
@Component({
  selector: 'app-edit-profile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-button (click)="modals.dismiss()">Annuler</ion-button></ion-buttons>
        <ion-title>Modifier le profil</ion-title>
        <ion-buttons slot="end">
          <ion-button strong [disabled]="!valid() || busy()" (click)="save()">Enregistrer</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="stack">
        <input
          class="field"
          placeholder="Prénom"
          aria-label="Prénom"
          autocomplete="given-name"
          [ngModel]="firstName()"
          (ngModelChange)="firstName.set($event)"
        />
        <input
          class="field"
          placeholder="Nom"
          aria-label="Nom"
          autocomplete="family-name"
          [ngModel]="lastName()"
          (ngModelChange)="lastName.set($event)"
        />
        <input
          class="field"
          placeholder="Pseudo"
          aria-label="Pseudo"
          autocapitalize="off"
          [ngModel]="userName()"
          (ngModelChange)="userName.set($event)"
        />
        <small class="muted">Votre tag public devient « {{ userName() || 'pseudo' }}#{{ profile().hashtag }} ».</small>
        <label class="muted small">
          Date de naissance
          <input
            class="field"
            type="date"
            [min]="bounds.min"
            [max]="bounds.max"
            [ngModel]="birthDate()"
            (ngModelChange)="birthDate.set($event)"
          />
        </label>
        <small class="muted">Tes amis verront le jour et le mois, jamais ton année.</small>
        @if (birthDate() && dateError()) {
          <p class="error">{{ dateError() }}</p>
        }
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </div>
    </ion-content>
  `,
  styles: `
    small,
    .small {
      margin: 0 4px;
      font-size: 13px;
    }
  `,
})
export class EditProfileComponent implements OnInit {
  readonly modals = inject(ModalController);
  private readonly users = inject(UserService);
  readonly profile = input.required<User>();
  readonly bounds = birthDateBounds();
  readonly firstName = signal('');
  readonly lastName = signal('');
  readonly userName = signal('');
  readonly birthDate = signal('');
  readonly busy = signal(false);
  readonly error = signal('');
  readonly dateError = computed(() => birthDateError(this.birthDate()));
  readonly valid = computed(() => !!this.userName().trim() && (!this.birthDate() || !this.dateError()));

  ngOnInit(): void {
    const p = this.profile();
    this.firstName.set(p.firstName ?? '');
    this.lastName.set(p.lastName ?? '');
    this.userName.set(p.userName);
    this.birthDate.set(p.birthDate ?? '');
  }

  async save(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await firstValueFrom(
        this.users.updateProfile({
          userName: this.userName().trim(),
          firstName: this.firstName().trim(),
          lastName: this.lastName().trim(),
        }),
      );
      if (this.birthDate() && this.birthDate() !== this.profile().birthDate) {
        await firstValueFrom(this.users.completeRegistration({ birthDate: this.birthDate() }));
      }
      this.modals.dismiss(true);
    } catch {
      this.error.set("Le profil n'a pas pu être enregistré. Ce pseudo est peut-être déjà pris.");
      this.busy.set(false);
    }
  }
}
