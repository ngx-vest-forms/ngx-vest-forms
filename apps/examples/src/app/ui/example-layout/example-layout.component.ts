import {
  afterNextRender,
  Component,
  DestroyRef,
  type ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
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
          <!-- A tab stop only while it scrolls, so the keyboard can scroll it. -->
          <div
            #aside
            class="aside focus-visible:outline-primary-600 dark:focus-visible:outline-primary-400 focus-visible:outline-2 focus-visible:outline-offset-2"
            [attr.tabindex]="asideScrolls() ? 0 : null"
            [attr.role]="asideScrolls() ? 'region' : null"
            [attr.aria-label]="asideScrolls() ? 'Live form output' : null"
          >
            <div #asideContent class="flex flex-col gap-6">
              <ng-content select="[exampleAside]" />
            </div>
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
      min-inline-size: 0;
    }

    /*
     * The app sidebar opens at 64rem and narrows the page. Two columns below
     * that width would fold back to one there.
     */
    @media (min-width: 64rem) {
      @container example-columns (min-width: 52rem) {
        .columns {
          grid-template-columns: minmax(0, 2fr) minmax(18rem, 1fr);
        }

        .aside {
          position: sticky;
          inset-block-start: 2rem;
          align-self: start;
          max-block-size: calc(100dvh - 4rem);
          overflow-y: auto;
          scrollbar-width: thin;
        }
      }
    }
  `,
})
export class ExampleLayout {
  readonly content = input.required<ExampleContent>();

  protected readonly asideScrolls = signal(false);

  private readonly aside = viewChild.required<ElementRef<HTMLElement>>('aside');
  private readonly asideContent =
    viewChild.required<ElementRef<HTMLElement>>('asideContent');

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      // The unit tests run in jsdom, which has no ResizeObserver.
      if (!('ResizeObserver' in globalThis)) return;

      const aside = this.aside().nativeElement;
      const observer = new ResizeObserver(() =>
        this.asideScrolls.set(aside.scrollHeight > aside.clientHeight)
      );
      // The box changes with the viewport, the content with the form.
      observer.observe(aside);
      observer.observe(this.asideContent().nativeElement);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
