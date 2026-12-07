import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import type { Closeness } from '../models/friendship.model';
import { CelebrationService } from '../services/celebration.service';

const CELEBRATIONS: Record<Closeness, { emoji: string; title: string; message: string }> = {
  INTIMATE: { emoji: '💝', title: 'maintenant intimes', message: 'Votre lien passe au niveau supérieur.' },
  CLOSE: { emoji: '🧡', title: 'maintenant proches', message: 'Vous partagez désormais un peu plus.' },
  FRIEND: { emoji: '🤝', title: 'amis', message: '' },
};

/** A closeness upgrade just accepted: the new level's glow, over the whole app for a moment. */
@Component({
  selector: 'app-celebration',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (celebrations.closeness(); as c) {
      <button class="veil" (click)="celebrations.dismiss()" role="status">
        <div class="glow"></div>
        <span class="emoji">{{ copy[c.closeness].emoji }}</span>
        <strong>{{ c.name }} et toi êtes {{ copy[c.closeness].title }}</strong>
        <span>{{ copy[c.closeness].message }}</span>
      </button>
    }
  `,
  styles: `
    .veil {
      position: fixed;
      inset: 0;
      z-index: 30000;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 32px;
      border: 0;
      color: var(--ink);
      font: inherit;
      background: color-mix(in srgb, var(--bg-canvas) 70%, transparent);
      backdrop-filter: blur(6px);
      text-align: center;
      animation: in 0.3s ease-out;
    }
    .glow {
      position: absolute;
      width: 260px;
      height: 260px;
      border-radius: 50%;
      background: var(--brand-gradient);
      filter: blur(50px);
      opacity: 0.45;
    }
    .emoji {
      position: relative;
      font-size: 54px;
    }
    strong {
      position: relative;
      font-size: 20px;
    }
    span {
      position: relative;
      color: var(--ink-2);
    }
    @keyframes in {
      from {
        opacity: 0;
        transform: scale(0.9);
      }
    }
  `,
})
export class CelebrationComponent {
  readonly celebrations = inject(CelebrationService);
  readonly copy = CELEBRATIONS;
}
