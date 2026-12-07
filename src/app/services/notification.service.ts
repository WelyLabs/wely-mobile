import { Injectable, inject } from '@angular/core';
import { ToastController } from '@ionic/angular';

import type { AppNotification } from '../models/notification.model';

/** Short messages over the app, as Ionic toasts (wely-web uses Material snack bars). */
@Injectable({
  providedIn: 'root',
})
export class NotificationService {
  private readonly toasts = inject(ToastController);

  /** A notification from the notification center, while the app is open on another screen. */
  showNotification(notification: AppNotification): void {
    this.show({ header: notification.title, message: notification.body, position: 'top', duration: 5000 });
  }

  /** A short message with one action, which runs if the user takes it. */
  showAction(message: string, action: string, onAction: () => void): void {
    this.show({ message, duration: 5000, buttons: [{ text: action, handler: onAction }] });
  }

  /** A message that stays until the user closes it, across the top of the app. */
  showBanner(message: string): void {
    this.show({ message, position: 'top', buttons: [{ text: 'Fermer', role: 'cancel' }] });
  }

  showInfo(message: string): void {
    this.show({ message, duration: 3000 });
  }

  private show(options: Parameters<ToastController['create']>[0]): void {
    this.toasts.create({ position: 'bottom', ...options }).then((toast) => toast.present());
  }
}
