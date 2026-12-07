import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { IconComponent } from './icon.component';

/** Wely's empty or failed screen: the symbol in a soft gradient disc, a title, a line, actions. */
@Component({
  selector: 'app-empty',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="disc"><app-icon [name]="icon()" aria-hidden="true" /></div>
    <h3>{{ title() }}</h3>
    @if (message()) {
      <p>{{ message() }}</p>
    }
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 32px;
      text-align: center;
    }
    .disc {
      display: grid;
      place-items: center;
      width: 76px;
      height: 76px;
      border-radius: 50%;
      background: var(--brand-tint);
      font-size: 24px;
      color: var(--ion-color-primary);
    }
    h3 {
      margin: 4px 0 0;
      font-size: 20px;
      font-weight: 600;
    }
    p {
      margin: 0;
      color: var(--ink-2);
      font-size: 15px;
    }
  `,
})
export class EmptyStateComponent {
  readonly title = input.required<string>();
  readonly icon = input('auto_awesome');
  readonly message = input<string>();
}
