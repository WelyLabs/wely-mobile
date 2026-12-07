import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { MediaStreamDirective } from '../core/ui/media-stream.directive';
import { CallService } from '../services/call.service';
import { AvatarStackComponent } from '../ui/avatar-stack.component';
import { AvatarComponent } from '../ui/avatar.component';
/** Over every tab: the call in progress, or the one ringing. */
import { IconComponent } from '../ui/icon.component';
import { PeopleService } from '../ui/people.service';

@Component({
  selector: 'app-call-overlay',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AvatarComponent, AvatarStackComponent, IconComponent, MediaStreamDirective],
  templateUrl: 'call-overlay.component.html',
  styleUrls: ['call-overlay.component.scss'],
})
export class CallOverlayComponent {
  readonly calls = inject(CallService);
  readonly people = inject(PeopleService);

  readonly status = computed(() => {
    switch (this.calls.connection()) {
      case 'failed':
        return 'La connexion a été perdue';
      case 'connected':
        if (!this.calls.participants().length) return 'En attente des autres…';
        return this.calls.call()?.media === 'VIDEO' ? 'Appel vidéo' : 'Appel audio';
      default:
        return 'Connexion…';
    }
  });
  /** Who it rings, while nobody else is in. */
  readonly ringing = computed(() => (this.calls.call()?.memberIds ?? []).filter((id) => id !== this.people.myId()));
  readonly ringingNames = computed(() =>
    this.ringing()
      .map((id) => this.people.plainName(id))
      .join(', '),
  );
}
