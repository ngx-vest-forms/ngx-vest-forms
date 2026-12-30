import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ExampleContent } from '../../shared/example-content';
import { Card } from '../card/card.component';

/**
 * Renders the explanation in a demo's `<demo>.content.ts`
 * ({@link ExampleContent}): why the demo matters, what it demonstrates and what
 * you learn from it. Every demo documents itself with the same structure.
 */
@Component({
  selector: 'ngx-example-cards',
  imports: [Card, RouterLink],
  template: `
    <h2 class="text-xl font-bold text-gray-900 dark:text-white">
      Why this matters
    </h2>
    <p class="mt-2 max-w-[65ch] text-pretty text-gray-700 dark:text-gray-200">
      {{ content().why }}
    </p>

    <div class="mt-6 grid gap-6 md:grid-cols-2">
      <ngx-card>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">
          {{ content().demonstrates.title }}
        </h2>
        <ul class="mt-4 space-y-1.5 text-sm text-gray-600 dark:text-gray-300">
          @for (point of content().demonstrates.points; track point) {
            <li class="flex min-w-0 gap-2">
              <span
                class="shrink-0 text-gray-500 dark:text-gray-400"
                aria-hidden="true"
                >▸</span
              >
              <span class="min-w-0 wrap-anywhere">{{ point }}</span>
            </li>
          }
        </ul>
      </ngx-card>

      <ngx-card>
        <h2 class="text-base font-semibold text-gray-900 dark:text-white">
          {{ content().learn.title }}
        </h2>
        <div class="mt-3 space-y-4">
          @for (section of content().learn.sections; track section.title) {
            <div>
              <h3
                class="text-sm font-semibold text-gray-700 dark:text-gray-300"
              >
                {{ section.title }}
              </h3>
              <ul
                class="mt-2.5 space-y-1.5 text-sm text-gray-600 dark:text-gray-300"
              >
                @for (point of section.points; track point) {
                  <li class="flex min-w-0 gap-2">
                    <span
                      class="shrink-0 text-gray-500 dark:text-gray-400"
                      aria-hidden="true"
                      >▸</span
                    >
                    <span class="min-w-0 wrap-anywhere">{{ point }}</span>
                  </li>
                }
              </ul>
            </div>
          }
        </div>
        @if (content().learn.nextStep; as nextStep) {
          <a
            [routerLink]="['/', nextStep.route]"
            class="text-primary-700 hover:text-primary-800 dark:text-primary-400 dark:hover:text-primary-300 mt-4 inline-flex min-h-6 items-center gap-1 text-sm font-medium"
          >
            {{ nextStep.label }}
            <span aria-hidden="true">→</span>
          </a>
        }
      </ngx-card>
    </div>
  `,
  host: { style: 'display: block;' },
})
export class ExampleCardsComponent {
  /** The page's typed content metadata, authored in `<demo>.content.ts`. */
  readonly content = input.required<ExampleContent>();
}
