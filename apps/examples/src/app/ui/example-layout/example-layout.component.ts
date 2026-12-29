import { Component, input } from '@angular/core';
import type { ExampleContent } from '../../shared/example-content';
import { ExampleCardsComponent } from '../example-cards/example-cards.component';
import { PageTitle } from '../page-title/page-title.component';
import { SourceLinks } from '../source-links/source-links.component';

/**
 * Layout of every demo page: title and source links, then the form, then the
 * explanation.
 *
 * - Default slot: the form and its outcome messages.
 * - `exampleControls`: controls that drive the demo and are not part of the
 *   form. They sit above it, so keep them to a row or two.
 * - `exampleAside`: the Form State card and other live output. It follows the
 *   form in the DOM. When the page has room it sits beside the form and stays
 *   in view; if it is taller than the viewport it scrolls on its own.
 */
@Component({
  selector: 'ngx-example-layout',
  imports: [ExampleCardsComponent, PageTitle, SourceLinks],
  template: `
    <div class="page-container">
      <ngx-page-title />
      <ngx-source-links class="mb-5" [sources]="content().sources" />

      <ng-content select="[exampleControls]" />

      <div class="columns-container">
        <div class="columns">
          <div class="flex min-w-0 flex-col gap-6">
            <!-- Heads the h3 headings of sections and outcome messages. -->
            <h2 class="sr-only">Example form</h2>
            <ng-content />
          </div>
          <div class="aside">
            <ng-content select="[exampleAside]" />
          </div>
        </div>
      </div>

      <ngx-example-cards class="mt-12" [content]="content()" />
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .columns-container {
      container: example-columns / inline-size;
    }

    .columns {
      display: grid;
      grid-template-columns: minmax(0, 1fr);
      gap: 2rem;
    }

    .aside {
      /* Clears the sticky top bar, which the app shell shows below 64rem. */
      --aside-top: 5rem;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
      min-inline-size: 0;
    }

    @container example-columns (min-width: 52rem) {
      .columns {
        grid-template-columns: minmax(0, 2fr) minmax(18rem, 1fr);
      }

      .aside {
        position: sticky;
        inset-block-start: var(--aside-top);
        align-self: start;
        max-block-size: calc(100dvh - var(--aside-top) - 2rem);
        overflow-y: auto;
        scrollbar-width: thin;
      }
    }

    @media (min-width: 64rem) {
      .aside {
        --aside-top: 2rem;
      }
    }
  `,
})
export class ExampleLayout {
  readonly content = input.required<ExampleContent>();
}
