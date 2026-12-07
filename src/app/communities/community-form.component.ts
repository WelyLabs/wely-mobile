import { HttpErrorResponse } from '@angular/common/http';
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

import type { Community, CommunityVisibility } from '../models/community.model';
import { COMMUNITY_LIMITS, communityErrorMessage } from '../models/community.model';
import { CommunityService } from '../services/community.service';
import { IconComponent } from '../ui/icon.component';
/** Creates or edits a community; dismisses with it once saved. */
@Component({
  selector: 'app-community-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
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
        <ion-title>{{ existing() ? 'Modifier' : 'Nouvelle communauté' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button strong [disabled]="!valid() || busy()" (click)="save()">{{
            existing() ? 'Enregistrer' : 'Créer'
          }}</ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      <div class="stack">
        <input
          class="field"
          placeholder="Nom"
          aria-label="Nom"
          [maxlength]="limits.nameMax"
          [ngModel]="name()"
          (ngModelChange)="name.set($event)"
        />
        <textarea
          class="field"
          placeholder="Description"
          aria-label="Description"
          [maxlength]="limits.descriptionMax"
          [ngModel]="details()"
          (ngModelChange)="details.set($event)"
        ></textarea>
        <small class="muted">3 à 60 caractères pour le nom, 500 au plus pour la description.</small>

        <p class="section-title">Centres d'intérêt</p>
        <div class="tags">
          @for (interest of interests(); track interest) {
            <button class="tag" (click)="removeInterest(interest)" [attr.aria-label]="'Retirer ' + interest">
              {{ interest }} <app-icon name="close" />
            </button>
          }
        </div>
        @if (interests().length < limits.interestsMax) {
          <form class="row" (ngSubmit)="addInterest()">
            <input
              class="field grow"
              name="interest"
              placeholder="Ajouter (ex. Randonnée)"
              aria-label="Centre d'intérêt"
              [(ngModel)]="newInterest"
            />
            <button class="btn btn-secondary" type="submit" [disabled]="!newInterest.trim()">Ajouter</button>
          </form>
        }

        <p class="section-title">Visibilité</p>
        <ion-segment [value]="visibility()" (ionChange)="visibility.set($any($event.detail.value))">
          <ion-segment-button value="PUBLIC"><app-icon name="public" /> Publique</ion-segment-button>
          <ion-segment-button value="PRIVATE"><app-icon name="lock" /> Privée</ion-segment-button>
        </ion-segment>
        <small class="muted">
          {{
            visibility() === 'PUBLIC'
              ? 'Tout le monde peut la trouver et la rejoindre.'
              : 'Visible et accessible sur invitation uniquement.'
          }}
        </small>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </div>
    </ion-content>
  `,
  styles: `
    .section-title {
      margin: 12px 4px 0;
    }
    .tag {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      border: 0;
      font: inherit;
      font-size: 13px;
    }
    small {
      margin: 0 4px;
      font-size: 13px;
    }
  `,
})
export class CommunityFormComponent implements OnInit {
  readonly modals = inject(ModalController);
  private readonly communities = inject(CommunityService);
  readonly existing = input<Community>();
  readonly limits = COMMUNITY_LIMITS;
  readonly name = signal('');
  readonly details = signal('');
  readonly interests = signal<string[]>([]);
  readonly visibility = signal<CommunityVisibility>('PUBLIC');
  readonly busy = signal(false);
  readonly error = signal('');
  newInterest = '';

  readonly valid = computed(() => {
    const length = this.name().trim().length;
    return (
      length >= this.limits.nameMin &&
      length <= this.limits.nameMax &&
      this.details().length <= this.limits.descriptionMax
    );
  });

  ngOnInit(): void {
    const c = this.existing();
    if (!c) return;
    this.name.set(c.name);
    this.details.set(c.description ?? '');
    this.interests.set([...c.interests]);
    this.visibility.set(c.visibility);
  }

  addInterest(): void {
    const value = this.newInterest.trim().slice(0, this.limits.interestMax);
    if (value && !this.interests().includes(value) && this.interests().length < this.limits.interestsMax) {
      this.interests.update((list) => [...list, value]);
    }
    this.newInterest = '';
  }

  removeInterest(interest: string): void {
    this.interests.update((list) => list.filter((i) => i !== interest));
  }

  async save(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    const request = {
      name: this.name().trim(),
      description: this.details().trim() || null,
      interests: this.interests(),
      visibility: this.visibility(),
    };
    try {
      const c = this.existing();
      const saved = await firstValueFrom(
        c ? this.communities.update(c.communityId, request) : this.communities.create(request),
      );
      this.modals.dismiss(saved);
    } catch (error) {
      const code = error instanceof HttpErrorResponse ? error.error?.code : undefined;
      this.error.set(communityErrorMessage(code) ?? "La communauté n'a pas pu être enregistrée.");
      this.busy.set(false);
    }
  }
}
