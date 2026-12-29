import {
  type FormFieldName,
  type NgxVestSuite,
  ROOT_FORM,
} from 'ngx-vest-forms';
import { fromEvent, lastValueFrom, takeUntil } from 'rxjs';
import { create, enforce, omitWhen, test, warn } from 'vest';
import type { AddressModel } from '../../shared/models/address.model';
import { addressValidations } from '../../shared/validations/address.validations';
import { phonenumberValidations } from '../../shared/validations/phonenumber.validations';
import type { PurchaseFormModel } from './purchase-form.model';
import type { SwapiService } from './swapi.service';

type PurchaseValidationSwapi = Pick<SwapiService, 'userIdExists'>;

export const createPurchaseValidationSuite = (
  swapiService: PurchaseValidationSwapi
): NgxVestSuite<PurchaseFormModel> => {
  const suite: NgxVestSuite<PurchaseFormModel> = create(
    (model: PurchaseFormModel) => {
      test(ROOT_FORM, 'Brecht is not 30 anymore', () => {
        const ageValue = Number(model.age);
        enforce(
          model.firstName === 'Brecht' &&
            model.lastName === 'Billiet' &&
            ageValue === 30
        ).isFalsy();
      });

      omitWhen(!model.userId || (model.userId as string).trim() === '', () => {
        test('userId', 'userId is already taken', async ({ signal }) => {
          const exists = await lastValueFrom(
            swapiService
              .userIdExists(model.userId as string)
              .pipe(takeUntil(fromEvent(signal, 'abort')))
          );

          enforce(exists).isFalsy();
        });
      });

      test('firstName', 'First name is required', () => {
        enforce(model.firstName).isNotBlank();
      });
      test('lastName', 'Last name is required', () => {
        enforce(model.lastName).isNotBlank();
      });
      test('birthDate', 'Birth date is required', () => {
        enforce(model.birthDate).isNotEmpty();
      });
      test('age', 'Age is required', () => {
        // Vest 6: isNotBlank is typed for string; form inputs are strings at runtime
        enforce(String(model.age ?? '')).isNotBlank();
      });
      // No age yet means no emergency contact rule yet.
      omitWhen((model.age ?? 18) >= 18, () => {
        test('emergencyContact', 'Emergency contact is required', () => {
          enforce(model.emergencyContact).isNotBlank();
        });
      });
      test('gender', 'Gender is required', () => {
        enforce(model.gender).isNotBlank();
      });
      omitWhen(model.gender !== 'other', () => {
        test(
          'genderOther',
          'If gender is other, you have to specify the gender',
          () => {
            enforce(model.genderOther).isNotBlank();
          }
        );
      });
      test('productId', 'Product is required', () => {
        enforce(model.productId).isNotBlank();
      });
      test('quantity', 'Quantity is required', () => {
        // Vest 6: isNotBlank is typed for string; form inputs are strings at runtime
        enforce(String(model.quantity ?? '')).isNotBlank();
      });
      test('quantity', 'Quantity must be at least 1', () => {
        enforce(model.quantity).greaterThan(0);
      });
      omitWhen((model.quantity || 0) <= 5, () => {
        test(
          'justification',
          'Justification is required when quantity exceeds 5',
          () => {
            enforce(model.justification).isNotBlank();
          }
        );
      });
      addressValidations(
        model.addresses?.billingAddress,
        'addresses.billingAddress'
      );
      omitWhen(
        !model.addresses?.shippingAddressDifferentFromBillingAddress,
        () => {
          addressValidations(
            model.addresses?.shippingAddress,
            'addresses.shippingAddress'
          );
          // Two blank addresses are missing, not the same.
          omitWhen(isBlankAddress(model.addresses?.billingAddress), () => {
            test('addresses', 'The addresses appear to be the same', () => {
              enforce(
                JSON.stringify(model.addresses?.billingAddress)
              ).notEquals(JSON.stringify(model.addresses?.shippingAddress));
            });
          });
        }
      );
      test('passwords.password', 'Password is not filled in', () => {
        enforce(model.passwords?.password).isNotBlank();
      });
      // Non-blocking password strength warnings
      omitWhen(!model.passwords?.password, () => {
        test(
          'passwords.password',
          'Password should be at least 12 characters for better security',
          () => {
            warn();
            enforce(model.passwords?.password).longerThanOrEquals(12);
          }
        );

        test(
          'passwords.password',
          'Consider using a mix of uppercase, lowercase, numbers, and symbols',
          () => {
            warn();
            const password = model.passwords?.password || '';
            const hasUpper = /[A-Z]/.test(password);
            const hasLower = /[a-z]/.test(password);
            const hasNumber = /[0-9]/.test(password);
            const hasSymbol = /[^A-Za-z0-9]/.test(password);
            enforce(hasUpper && hasLower && hasNumber && hasSymbol).isTruthy();
          }
        );
      });
      omitWhen(!model.passwords?.password, () => {
        test(
          'passwords.confirmPassword',
          'Confirm password is not filled in',
          () => {
            enforce(model.passwords?.confirmPassword).isNotBlank();
          }
        );
      });
      omitWhen(
        !model.passwords?.password || !model.passwords?.confirmPassword,
        () => {
          test('passwords', 'Passwords do not match', () => {
            enforce(model.passwords?.confirmPassword).equals(
              model.passwords?.password
            );
          });
        }
      );
      phonenumberValidations(model?.phonenumbers, 'phonenumbers');
    }
  );

  return suite;
};

function isBlankAddress(address: AddressModel | undefined): boolean {
  return !Object.values(address ?? {}).some((part) => part?.trim());
}

/**
 * Rule messages per field path. `_flat` is the form-state card's key for
 * messages that belong to no single field (here, the per-row phone checks).
 */
type RulesByField = Partial<
  Record<FormFieldName<PurchaseFormModel> | '_flat', string[]>
>;

export const purchaseValidationErrorRulesByField = {
  [ROOT_FORM]: ['Brecht is not 30 anymore'],
  userId: ['userId is already taken'],
  firstName: ['First name is required'],
  lastName: ['Last name is required'],
  birthDate: ['Birth date is required'],
  age: ['Age is required'],
  emergencyContact: ['Emergency contact is required'],
  gender: ['Gender is required'],
  genderOther: ['If gender is other, you have to specify the gender'],
  productId: ['Product is required'],
  quantity: ['Quantity is required', 'Quantity must be at least 1'],
  justification: ['Justification is required when quantity exceeds 5'],
  'addresses.billingAddress.street': ['Street is required'],
  'addresses.billingAddress.city': ['City is required'],
  'addresses.billingAddress.zipcode': ['Zipcode is required'],
  'addresses.billingAddress.number': ['Number is required'],
  'addresses.billingAddress.country': ['Country is required'],
  'addresses.shippingAddress.street': ['Street is required'],
  'addresses.shippingAddress.city': ['City is required'],
  'addresses.shippingAddress.zipcode': ['Zipcode is required'],
  'addresses.shippingAddress.number': ['Number is required'],
  'addresses.shippingAddress.country': ['Country is required'],
  addresses: ['The addresses appear to be the same'],
  'passwords.password': ['Password is not filled in'],
  'passwords.confirmPassword': ['Confirm password is not filled in'],
  passwords: ['Passwords do not match'],
  phonenumbers: ['You should have at least one phonenumber'],
  _flat: ['Should be a valid phonenumber'],
} satisfies RulesByField;

export const purchaseValidationWarningRulesByField = {
  'passwords.password': [
    'Password should be at least 12 characters for better security',
    'Consider using a mix of uppercase, lowercase, numbers, and symbols',
  ],
} satisfies RulesByField;

export const purchaseValidationRulesByField = {
  ...purchaseValidationErrorRulesByField,
  'passwords.password': [
    ...purchaseValidationErrorRulesByField['passwords.password'],
    ...purchaseValidationWarningRulesByField['passwords.password'],
  ],
} satisfies RulesByField;
