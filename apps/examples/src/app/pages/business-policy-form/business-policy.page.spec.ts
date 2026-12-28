import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { BusinessPolicyFormBody } from './business-policy.form';
import { BusinessPolicyPageComponent } from './business-policy.page';
import { businessPolicySuite } from './business-policy.validations';

describe('Business Policy page: the conditional VAT ID field', () => {
  let fixture: ComponentFixture<BusinessPolicyPageComponent>;
  let root: HTMLElement;

  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };

  /** Re-renders until the assertion passes (Vest runs and settles async). */
  const eventually = (assertion: () => void): Promise<void> =>
    vi.waitFor(async () => {
      await settle();
      assertion();
    });

  const vatId = (): HTMLInputElement | null =>
    root.querySelector<HTMLInputElement>('#vatId');

  const select = async (id: string, value: string): Promise<void> => {
    const element = root.querySelector<HTMLSelectElement>(`#${id}`)!;
    element.value = value;
    element.dispatchEvent(new Event('change'));
    await settle();
  };

  const type = async (id: string, value: string): Promise<void> => {
    const element = root.querySelector<HTMLInputElement>(`#${id}`)!;
    element.value = value;
    element.dispatchEvent(new Event('input'));
    await settle();
  };

  const feedback = () =>
    (
      fixture.debugElement.query(By.directive(BusinessPolicyFormBody))
        .componentInstance as BusinessPolicyFormBody
    ).feedback;

  beforeEach(async () => {
    businessPolicySuite.reset();
    await TestBed.configureTestingModule({
      imports: [BusinessPolicyPageComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(BusinessPolicyPageComponent);
    root = fixture.nativeElement;
    await settle();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not wait for the VAT ID while the field is hidden', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    await select('accountType', 'business');
    await select('country', 'US');
    expect(vatId()).toBeNull();

    // The pipeline logs NGX-107 after 2 seconds without the control.
    await new Promise((resolve) => {
      setTimeout(resolve, 2500);
    });

    expect(warn).not.toHaveBeenCalled();
  });

  it('requires the VAT ID as soon as the field appears', async () => {
    await select('accountType', 'business');
    await select('country', 'DE');

    expect(vatId()).not.toBeNull();
    await eventually(() =>
      expect(feedback().formState().errors['vatId']).toEqual([
        'VAT ID is required for EU-based business accounts',
      ])
    );
  });

  it('drops the personal credit hint when the switch to business shows the VAT ID', async () => {
    await select('accountType', 'personal');
    await select('country', 'DE');
    await type('requestedCreditLimit', '6000');
    await eventually(() =>
      expect(feedback().warnings()['requestedCreditLimit']).toEqual([
        'Personal accounts above 5000 usually need a business upgrade',
      ])
    );

    await select('accountType', 'business');

    expect(vatId()).not.toBeNull();
    await eventually(() =>
      expect(feedback().warnings()['requestedCreditLimit'] ?? []).toEqual([])
    );
  });
});
