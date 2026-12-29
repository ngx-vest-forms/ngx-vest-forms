import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  createValidationConfig,
  type NgxFieldBlurEvent,
  type NgxSubmitSettledEvent,
} from 'ngx-vest-forms';
import {
  catchError,
  concatMap,
  defer,
  EMPTY,
  filter,
  Subject,
  tap,
} from 'rxjs';
import { AlertPanel } from '../../ui/alert-panel/alert-panel.component';
import { Card } from '../../ui/card/card.component';
import { ExampleCardsComponent } from '../../ui/example-cards/example-cards.component';
import { FormStateCardComponent } from '../../ui/form-state/form-state.component';
import {
  IntroItemComponent,
  IntroSectionComponent,
} from '../../ui/intro-section';
import { PageTitle } from '../../ui/page-title/page-title.component';
import { autoSaveContent } from './auto-save-demo.content';
import { AutoSaveDemoFormBody } from './auto-save-demo.form';
import {
  type AutoSaveDemoModel,
  initialAutoSaveDemoValue,
} from './auto-save-demo.model';
import {
  AutoSaveDemoService,
  type AutoSaveDraftResult,
  type AutoSaveTrigger,
  type StoredAutoSaveDraft,
} from './auto-save-demo.service';
import {
  autoSaveDemoSuite,
  autoSaveDemoValidationErrorRulesByField,
  autoSaveDemoValidationWarningRulesByField,
} from './auto-save-demo.validations';

/** Marks a save that a valid submit started instead of a field blur. */
const SUBMIT_TRIGGER = 'submit';

type AlertTone = 'error' | 'info' | 'success' | 'warning';

type AutoSaveStatus =
  | { kind: 'idle' }
  | { kind: 'saving'; field: AutoSaveTrigger }
  | {
      kind: 'saved';
      field: AutoSaveTrigger;
      savedAtLabel: string;
      version: number;
    }
  | { kind: 'error'; field: AutoSaveTrigger; message: string };

type AutoSaveRequest = {
  field: AutoSaveTrigger;
  key: string;
  draft: AutoSaveDemoModel;
  generation: number;
};

@Component({
  selector: 'ngx-auto-save-demo-page',
  imports: [
    AlertPanel,
    Card,
    ExampleCardsComponent,
    FormStateCardComponent,
    PageTitle,
    IntroSectionComponent,
    IntroItemComponent,
    AutoSaveDemoFormBody,
  ],
  templateUrl: './auto-save-demo.page.html',
})
export class AutoSaveDemoPageComponent {
  protected readonly feedback = computed(() => this.formBody()?.feedback);
  private readonly autoSaveService = inject(AutoSaveDemoService);
  private readonly formBody = viewChild(AutoSaveDemoFormBody);
  private readonly autoSaveRequests = new Subject<AutoSaveRequest>();
  private readonly restoredDraft = this.autoSaveService.loadDraft();
  // Bumped on reset; queued requests carrying an older generation are
  // dropped before the network call runs so a Reset clicked while a save
  // is queued cannot rewrite sessionStorage with stale draft data.
  #saveGeneration = 0;

  protected readonly formValue = signal<AutoSaveDemoModel>(
    this.restoredDraft?.draft ?? initialAutoSaveDemoValue
  );
  protected readonly exampleContent = autoSaveContent;
  protected readonly suite = autoSaveDemoSuite;
  // The email field exists only for email updates. A dependency on a field
  // that is not rendered makes the form wait for it and log NGX-107.
  private readonly usesEmail = computed(
    () => this.formValue().preferredContactMethod === 'email'
  );
  protected readonly validationConfig = computed(() => {
    const config = createValidationConfig<AutoSaveDemoModel>().bidirectional(
      'quantity',
      'quantityJustification'
    );
    if (this.usesEmail()) {
      config.whenChanged('preferredContactMethod', 'email');
    }
    return config.build();
  });

  protected readonly saveStatus = signal<AutoSaveStatus>({ kind: 'idle' });
  private readonly lastSavedDraftKey = signal(
    this.#createDraftKey(this.restoredDraft?.draft ?? initialAutoSaveDemoValue)
  );
  private readonly lastQueuedDraftKey = signal<string | null>(null);
  protected readonly storageKey = this.autoSaveService.storageKey;
  protected readonly restoredFromSession = signal(!!this.restoredDraft);

  protected readonly validationErrorRules =
    autoSaveDemoValidationErrorRulesByField;
  protected readonly validationWarningRules =
    autoSaveDemoValidationWarningRulesByField;

  protected readonly hasUnsavedChanges = computed(
    () => this.#createDraftKey(this.formValue()) !== this.lastSavedDraftKey()
  );

  protected readonly saveTone = computed<AlertTone>(() => {
    switch (this.saveStatus().kind) {
      case 'saving':
        return 'info';
      case 'saved':
        return 'success';
      case 'error':
        return 'error';
      case 'idle':
      default:
        return 'warning';
    }
  });

  protected readonly saveTitle = computed(() => {
    switch (this.saveStatus().kind) {
      case 'saving':
        return 'Saving draft';
      case 'saved':
        return 'Draft saved';
      case 'error':
        return 'Draft save failed';
      case 'idle':
      default:
        return 'Auto-save ready';
    }
  });

  protected readonly saveMessages = computed(() => {
    const status = this.saveStatus();

    switch (status.kind) {
      case 'saving':
        return [
          `Saving the latest draft after ${this.#describeTrigger(status.field)}.`,
          'Validation keeps running independently, so draft persistence does not pretend to be final submission.',
        ];
      case 'saved':
        return [
          `Saved after ${this.#describeTrigger(status.field)}.`,
          `Draft version ${status.version} persisted at ${status.savedAtLabel}.`,
        ];
      case 'error':
        return [
          status.message,
          status.field === SUBMIT_TRIGGER
            ? 'Submit the form again to retry.'
            : `Blur “${this.#humanizeField(status.field)}” again after fixing the draft to retry.`,
        ];
      case 'idle':
      default:
        return [
          'Blur any changed field to save a draft.',
          'Untouched dependent fields can still stay visually quiet until their own blur.',
        ];
    }
  });

  protected readonly formInfo = computed(() => {
    const messages = [
      this.hasUnsavedChanges()
        ? 'Current form state has changes that have not been saved as a draft yet.'
        : 'Current form state matches the latest saved draft.',
      `Drafts are temporarily stored in sessionStorage under ${this.storageKey}.`,
    ];

    const status = this.saveStatus();
    if (status.kind === 'saved') {
      messages.push(
        `Latest save: after ${this.#describeTrigger(status.field)}, at ${status.savedAtLabel}.`
      );
    }

    if (status.kind === 'error') {
      messages.push(
        'The last save attempt failed, but validation state is still intact.'
      );
    }

    if (this.restoredFromSession()) {
      messages.push(
        'A previous draft was restored from sessionStorage for this browser tab.'
      );
    }

    return messages;
  });

  constructor() {
    this.#applyRestoredDraftStatus(this.restoredDraft);

    this.autoSaveRequests
      .pipe(
        concatMap((request) =>
          defer(() => {
            // Drop requests queued before the most recent reset.
            if (request.generation !== this.#saveGeneration) {
              return EMPTY;
            }
            this.saveStatus.set({ kind: 'saving', field: request.field });
            return this.autoSaveService
              .saveDraft(request.draft, request.field)
              .pipe(
                filter(() => request.generation === this.#saveGeneration),
                tap((result) => this.#handleSaveSuccess(request, result)),
                catchError((error: unknown) => {
                  if (request.generation !== this.#saveGeneration) {
                    return EMPTY;
                  }
                  this.#handleSaveError(request, error);
                  return EMPTY;
                })
              );
          })
        ),
        takeUntilDestroyed()
      )
      .subscribe();
  }

  protected handleFieldBlur(event: NgxFieldBlurEvent<AutoSaveDemoModel>): void {
    if (!event.formValue || !event.dirty) {
      return;
    }

    const draft = structuredClone(event.formValue);
    const key = this.#createDraftKey(draft);
    if (key === this.lastSavedDraftKey() || key === this.lastQueuedDraftKey()) {
      return;
    }

    this.lastQueuedDraftKey.set(key);
    this.autoSaveRequests.next({
      field: event.field,
      key,
      draft,
      generation: this.#saveGeneration,
    });
  }

  protected save(event: NgxSubmitSettledEvent<AutoSaveDemoModel>): void {
    if (!event.valid || !event.value) {
      return;
    }

    const draft = event.value;
    const key = this.#createDraftKey(draft);
    if (key === this.lastSavedDraftKey() || key === this.lastQueuedDraftKey()) {
      return;
    }

    this.lastQueuedDraftKey.set(key);
    this.autoSaveRequests.next({
      field: SUBMIT_TRIGGER,
      key,
      draft,
      generation: this.#saveGeneration,
    });
  }

  protected reset(): void {
    // Bump the generation FIRST so any in-flight or queued save observed
    // by the concatMap stream is discarded before it can rewrite the
    // cleared draft.
    this.#saveGeneration++;
    this.formBody()?.resetFormState(initialAutoSaveDemoValue);
    this.formValue.set(initialAutoSaveDemoValue);
    this.autoSaveService.clearDraft();
    this.lastSavedDraftKey.set(this.#createDraftKey(initialAutoSaveDemoValue));
    this.lastQueuedDraftKey.set(this.#createDraftKey(initialAutoSaveDemoValue));
    this.restoredFromSession.set(false);
    this.saveStatus.set({ kind: 'idle' });
  }

  #handleSaveSuccess(
    request: AutoSaveRequest,
    result: AutoSaveDraftResult
  ): void {
    this.lastSavedDraftKey.set(request.key);
    this.saveStatus.set({
      kind: 'saved',
      field: result.field,
      savedAtLabel: this.#formatTimestamp(result.savedAt),
      version: result.version,
    });
  }

  #handleSaveError(request: AutoSaveRequest, error: unknown): void {
    if (this.lastQueuedDraftKey() === request.key) {
      this.lastQueuedDraftKey.set(null);
    }

    this.saveStatus.set({
      kind: 'error',
      field: request.field,
      message: this.#toErrorMessage(error),
    });
  }

  #createDraftKey(value: AutoSaveDemoModel): string {
    return JSON.stringify(value);
  }

  #applyRestoredDraftStatus(draft: StoredAutoSaveDraft | null): void {
    if (!draft) {
      return;
    }

    this.saveStatus.set({
      kind: 'saved',
      field: draft.field,
      savedAtLabel: this.#formatTimestamp(draft.savedAt),
      version: draft.version,
    });
    this.lastQueuedDraftKey.set(this.#createDraftKey(draft.draft));
  }

  #formatTimestamp(value: string): string {
    return new Intl.DateTimeFormat(undefined, {
      hour: 'numeric',
      minute: '2-digit',
      second: '2-digit',
    }).format(new Date(value));
  }

  #describeTrigger(trigger: AutoSaveTrigger): string {
    return trigger === SUBMIT_TRIGGER
      ? 'you submitted the form'
      : `blurring “${this.#humanizeField(trigger)}”`;
  }

  #humanizeField(field: AutoSaveTrigger): string {
    const normalized = field.replace(/([a-z])([A-Z])/g, '$1 $2');
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  }

  #toErrorMessage(error: unknown): string {
    if (error instanceof Error) {
      return error.message;
    }

    return 'Something went wrong while saving the draft.';
  }
}
