import { Injectable, inject } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { firstValueFrom } from 'rxjs';

import { pickOutingSlots } from '../core/ui/outing-proposal';
import { EventFormComponent } from '../events/event-form.component';
import type { FeedEvent } from '../services/event.service';
import { EventService } from '../services/event.service';

import { addDays, startOfDay } from './dates';

const SEARCH_DAYS = 7;
const SEARCH_MINUTES = 30;

/** « Proposer une sortie »: the form on up to three free evenings shared with the friend. */
@Injectable({ providedIn: 'root' })
export class OutingService {
  private readonly events = inject(EventService);
  private readonly modals = inject(ModalController);

  /** The created event, or nothing when the form was closed. A failed search still opens the form. */
  async propose(friendId: string): Promise<FeedEvent | undefined> {
    const now = new Date();
    const free = await firstValueFrom(
      this.events.findFreeSlots({
        friendIds: [friendId],
        start: now,
        end: addDays(startOfDay(now), SEARCH_DAYS),
        durationMinutes: SEARCH_MINUTES,
      }),
    ).catch(() => []);
    const modal = await this.modals.create({
      component: EventFormComponent,
      componentProps: { outing: pickOutingSlots(free, now) },
    });
    await modal.present();
    return (await modal.onWillDismiss<FeedEvent>()).data;
  }
}
