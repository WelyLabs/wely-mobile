import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { IonButton, IonButtons, IonContent, IonHeader, IonToolbar, ModalController } from '@ionic/angular';

import { IconComponent } from '../ui/icon.component';

/** A photo full screen; the browser's pinch zooms it. */
@Component({
  selector: 'app-photo-viewer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IonButton, IonButtons, IonContent, IonHeader, IconComponent, IonToolbar],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-buttons slot="start"><ion-button (click)="modals.dismiss()">Fermer</ion-button></ion-buttons>
        <ion-buttons slot="end">
          <ion-button [href]="url()" target="_blank" aria-label="Ouvrir"
            ><app-icon slot="icon-only" name="open_in_new"
          /></ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <img [src]="url()" alt="Photo" />
    </ion-content>
  `,
  styles: `
    ion-toolbar,
    ion-content {
      --background: #000;
      --color: #fff;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
  `,
})
export class PhotoViewerComponent {
  readonly modals = inject(ModalController);
  readonly url = input.required<string>();
}
