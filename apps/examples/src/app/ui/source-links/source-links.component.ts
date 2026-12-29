import { Component, input } from '@angular/core';
import type { ExampleSource } from '../../shared/example-content';

const PAGES_URL =
  'https://github.com/ngx-vest-forms/ngx-vest-forms/blob/master/apps/examples/src/app/pages/';

/** Links to the files behind a demo on GitHub. */
@Component({
  selector: 'ngx-source-links',
  template: `
    <div class="flex gap-x-4 text-sm">
      <p
        id="source-links-label"
        class="flex min-h-6 shrink-0 items-center self-start text-gray-700 dark:text-gray-200"
      >
        View source
      </p>
      <!-- Safari drops the list role from a list without markers. -->
      <ul
        role="list"
        aria-labelledby="source-links-label"
        class="flex flex-wrap gap-x-4"
      >
        @for (source of sources(); track source.path) {
          <li>
            <a
              [href]="pagesUrl + source.path"
              class="text-primary-700 hover:text-primary-800 dark:text-primary-400 dark:hover:text-primary-300 inline-flex min-h-6 items-center font-medium underline"
              >{{ source.label }}</a
            >
          </li>
        }
      </ul>
    </div>
  `,
  host: { style: 'display: block;' },
})
export class SourceLinks {
  readonly sources = input.required<readonly ExampleSource[]>();

  protected readonly pagesUrl = PAGES_URL;
}
