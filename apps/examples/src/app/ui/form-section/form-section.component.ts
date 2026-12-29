import { Component, input } from '@angular/core';

@Component({
  selector: 'ngx-form-section',
  template: `
    <section
      class="rounded-lg border border-gray-200 bg-white p-6 dark:border-gray-700 dark:bg-gray-800"
    >
      <h3 class="mb-3 text-sm font-semibold text-gray-700 dark:text-gray-200">
        {{ title() }}
      </h3>

      @if (description()) {
        <p
          class="mb-4 text-sm wrap-break-word text-gray-600 dark:text-gray-400"
        >
          {{ description() }}
        </p>
      }

      <ng-content></ng-content>
    </section>
  `,
  host: { style: 'display: block;' },
})
export class FormSectionComponent {
  readonly title = input.required<string>();
  readonly description = input<string>();
}
