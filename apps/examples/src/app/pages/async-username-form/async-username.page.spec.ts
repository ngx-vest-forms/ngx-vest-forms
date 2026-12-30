import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { map, timer } from 'rxjs';
import { vi } from 'vitest';
import { AsyncUsernamePageComponent } from './async-username.page';
import { UsernameAvailabilityService } from './username-availability.service';

describe('Async Username page: the availability hint', () => {
  let fixture: ComponentFixture<AsyncUsernamePageComponent>;
  let root: HTMLElement;

  const shows = (text: string): boolean =>
    root
      .querySelector('#username')!
      .closest('ngx-control-wrapper')!
      .textContent.includes(text);
  const isChecking = (): boolean => shows('Checking availability…');
  const isAvailable = (): boolean => shows('That username is available.');

  beforeEach(async () => {
    vi.useFakeTimers();
    await TestBed.configureTestingModule({
      imports: [AsyncUsernamePageComponent],
      providers: [
        provideRouter([]),
        {
          provide: UsernameAvailabilityService,
          // Slower than the 200ms after which the pending message shows.
          useValue: {
            isUsernameTaken: () => timer(300).pipe(map(() => false)),
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AsyncUsernamePageComponent);
    root = fixture.nativeElement;
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Lets time pass in small steps until the condition holds. */
  const passTimeUntil = async (condition: () => boolean): Promise<void> => {
    for (let elapsed = 0; elapsed < 5000 && !condition(); elapsed += 10) {
      await vi.advanceTimersByTimeAsync(10);
      fixture.detectChanges();
    }
    expect(condition()).toBe(true);
  };

  it('shows the hint only after the pending message has gone', async () => {
    const username = root.querySelector<HTMLInputElement>('#username')!;
    username.value = 'ada_lovelace';
    username.dispatchEvent(new Event('input'));
    username.dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    await passTimeUntil(isChecking);
    await passTimeUntil(() => !isChecking());
    // Two timers that end together are not enough: a browser can render
    // between them, and then shows both texts.
    expect(isAvailable()).toBe(false);

    await passTimeUntil(isAvailable);
    expect(isChecking()).toBe(false);
  });
});
