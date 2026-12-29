import { JsonPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

@Component({
  selector: 'ngx-json-preview',
  imports: [JsonPipe],
  template: `
    @if (title()) {
      <h3
        class="text-xs font-semibold tracking-wider text-gray-500 uppercase dark:text-gray-400"
      >
        {{ title() }}
      </h3>
    }

    <!-- Focusable so the keyboard can scroll it. -->
    <pre
      tabindex="0"
      role="region"
      [attr.aria-label]="title() || 'JSON preview'"
      class="focus-visible:outline-primary-600 dark:focus-visible:outline-primary-400 mt-2 overflow-x-auto overflow-y-auto rounded-lg bg-gray-50 p-3 text-xs text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-2 dark:bg-gray-900 dark:text-gray-300"
      [style.resize]="'vertical'"
      [style.minBlockSize]="'8lh'"
      [style.blockSize]="'min(' + maxLines() + 'lh, max-content)'"
      [style.maxBlockSize]="'max-content'"
      >{{ isStringValue() ? value() : (value() | json) }}</pre>
  `,
  host: { style: 'display: block;' },
})
export class JsonPreviewComponent {
  readonly title = input<string>();
  readonly value = input.required<unknown>();
  readonly maxLines = input(32);

  protected readonly isStringValue = computed(
    () => typeof this.value() === 'string'
  );
}
