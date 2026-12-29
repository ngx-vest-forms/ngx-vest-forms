import { Component, computed, viewChild } from '@angular/core';
import { Card } from '../../ui/card/card.component';
import { ExampleLayout } from '../../ui/example-layout/example-layout.component';
import { FormStateCardComponent } from '../../ui/form-state/form-state.component';
import { starterContent } from './starter.content';
import { StarterFormComponent } from './starter.form';

/**
 * Canonical starter contact form — the default "start here" demo.
 *
 * The form itself is the single copyable `StarterFormComponent`; this page
 * only adds chrome around it (title, source links, Form State card, explanation).
 */
@Component({
  selector: 'ngx-starter-page',
  imports: [Card, FormStateCardComponent, ExampleLayout, StarterFormComponent],
  templateUrl: './starter.page.html',
})
export class StarterPageComponent {
  protected readonly exampleContent = starterContent;

  private readonly starterForm = viewChild(StarterFormComponent);

  protected readonly feedback = computed(() => this.starterForm()?.feedback);
}
