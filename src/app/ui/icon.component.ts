import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * A Material Symbols Rounded glyph, as wely-web draws its icons on phones: outlined, or filled
 * with a `.fill` suffix (`favorite.fill`). Sized by the font size around it.
 */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '{{ glyph() }}',
  host: { 'aria-hidden': 'true', '[class.filled]': 'filled()' },
  styles: `
    :host {
      display: inline-block;
      flex: none;
      width: 1em;
      height: 1em;
      overflow: hidden;
      font-family: 'Material Symbols Rounded';
      font-size: 1.25em;
      font-weight: normal;
      font-style: normal;
      line-height: 1;
      letter-spacing: normal;
      text-transform: none;
      white-space: nowrap;
      direction: ltr;
      font-variation-settings:
        'FILL' 0,
        'wght' 400,
        'opsz' 24;
      -webkit-font-smoothing: antialiased;
    }
    :host(.filled) {
      font-variation-settings:
        'FILL' 1,
        'wght' 500,
        'opsz' 24;
    }
  `,
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly glyph = computed(() => this.name().replace(/\.fill$/, ''));
  readonly filled = computed(() => this.name().endsWith('.fill'));
}
