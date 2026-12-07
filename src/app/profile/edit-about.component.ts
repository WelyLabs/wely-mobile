import type { OnInit } from '@angular/core';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar, ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import type { ProfileAbout } from '../services/user.service';
import { ABOUT_LIMITS, UserService } from '../services/user.service';
import { IconComponent } from '../ui/icon.component';
/** Bio and interests; dismisses with what was stored. */
@Component({
  selector: 'app-edit-about',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, IonButton, IonButtons, IonContent, IonHeader, IconComponent, IonTitle, IonToolbar],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-button (click)="modals.dismiss()">Annuler</ion-button></ion-buttons>
        <ion-title>À propos</ion-title>
        <ion-buttons slot="end"
          ><ion-button strong [disabled]="busy()" (click)="save()">Enregistrer</ion-button></ion-buttons
        >
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="stack">
        <textarea
          class="field"
          placeholder="Une phrase sur vous"
          aria-label="Bio"
          [maxlength]="limits.bio"
          [ngModel]="bio()"
          (ngModelChange)="bio.set($event)"
        ></textarea>
        <small class="muted counter">{{ bio().length }}/{{ limits.bio }}</small>
        <p class="section-title">Centres d'intérêt</p>
        <div class="tags">
          @for (interest of interests(); track interest) {
            <button class="tag" (click)="remove(interest)" [attr.aria-label]="'Retirer ' + interest">
              {{ interest }} <app-icon name="close" />
            </button>
          }
        </div>
        @if (interests().length < limits.interests) {
          <form class="row" (ngSubmit)="add()">
            <input
              class="field grow"
              name="interest"
              placeholder="Ajouter"
              aria-label="Centre d'intérêt"
              [maxlength]="limits.interest"
              [(ngModel)]="newInterest"
            />
            <button class="btn btn-secondary" type="submit" [disabled]="!newInterest.trim()">Ajouter</button>
          </form>
        }
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </div>
    </ion-content>
  `,
  styles: `
    .counter {
      align-self: flex-end;
      margin-top: -8px;
      font-size: 12px;
    }
    .section-title {
      margin: 8px 4px 0;
    }
    .tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      border: 0;
      font: inherit;
      font-size: 13px;
    }
  `,
})
export class EditAboutComponent implements OnInit {
  readonly modals = inject(ModalController);
  private readonly users = inject(UserService);
  readonly about = input.required<ProfileAbout>();
  readonly limits = ABOUT_LIMITS;
  readonly bio = signal('');
  readonly interests = signal<string[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  newInterest = '';

  ngOnInit(): void {
    this.bio.set(this.about().bio ?? '');
    this.interests.set([...this.about().interests]);
  }

  add(): void {
    const value = this.newInterest.trim().slice(0, this.limits.interest);
    if (value && !this.interests().includes(value)) this.interests.update((list) => [...list, value]);
    this.newInterest = '';
  }

  remove(interest: string): void {
    this.interests.update((list) => list.filter((i) => i !== interest));
  }

  async save(): Promise<void> {
    this.busy.set(true);
    try {
      this.modals.dismiss(
        await firstValueFrom(this.users.updateAbout({ bio: this.bio().trim() || null, interests: this.interests() })),
      );
    } catch {
      this.error.set("Ça n'a pas pu être enregistré.");
      this.busy.set(false);
    }
  }
}
