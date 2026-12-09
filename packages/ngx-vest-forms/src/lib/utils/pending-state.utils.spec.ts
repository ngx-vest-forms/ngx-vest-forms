import { Injector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  createDebouncedPendingState,
  type DebouncedPendingStateOptions,
} from './pending-state.utils';

describe('pending-state.utils', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('createDebouncedPendingState', () => {
    it('throws outside an injection context unless an injector is passed', () => {
      const isPending = signal(false);
      expect(() => createDebouncedPendingState(isPending)).toThrow(
        /injection context/
      );

      const result = createDebouncedPendingState(
        isPending,
        { showAfter: 50 },
        { injector: TestBed.inject(Injector) }
      );
      isPending.set(true);
      TestBed.tick();
      vi.advanceTimersByTime(50);
      expect(result.showPendingMessage()).toBe(true);
    });

    it('shows the Pending message after the default 200 ms delay', () => {
      TestBed.runInInjectionContext(() => {
        const isPending = signal(false);
        const { showPendingMessage } = createDebouncedPendingState(isPending);
        expect(showPendingMessage()).toBe(false);

        isPending.set(true);
        TestBed.tick();

        vi.advanceTimersByTime(199);
        expect(showPendingMessage()).toBe(false);

        vi.advanceTimersByTime(1);
        expect(showPendingMessage()).toBe(true);
      });
    });

    it('should use custom showAfter delay', () => {
      TestBed.runInInjectionContext(() => {
        const isPending = signal(false);
        const options: DebouncedPendingStateOptions = { showAfter: 300 };
        const result = createDebouncedPendingState(isPending, options);

        isPending.set(true);
        expect(result.showPendingMessage()).toBe(false);

        vi.advanceTimersByTime(299);
        expect(result.showPendingMessage()).toBe(false);

        vi.advanceTimersByTime(1);
        expect(result.showPendingMessage()).toBe(true);
      });
    });

    it('should not show pending message if validation completes before showAfter delay', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // Start validation
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(0); // Flush effects
        expect(result.showPendingMessage()).toBe(false);

        // Complete validation before 200ms
        await vi.advanceTimersByTimeAsync(150);
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(0); // Flush effects

        // Advance past the original showAfter delay
        await vi.advanceTimersByTimeAsync(100);
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should keep pending message visible for minimum duration after shown (default 500ms)', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // Start and show pending message
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(200); // Show after delay
        expect(result.showPendingMessage()).toBe(true);

        // Complete validation immediately
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(0); // Flush effects
        expect(result.showPendingMessage()).toBe(true); // Still visible

        // Advance 499ms (just before minimum)
        await vi.advanceTimersByTimeAsync(499);
        expect(result.showPendingMessage()).toBe(true);

        // Advance to 500ms (at minimum)
        await vi.advanceTimersByTimeAsync(1);
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should use custom minimumDisplay duration', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const options: DebouncedPendingStateOptions = {
          showAfter: 200,
          minimumDisplay: 1000,
        };
        const result = createDebouncedPendingState(isPending, options);

        // Show pending message
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(200);
        expect(result.showPendingMessage()).toBe(true);

        // Complete validation
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(0); // Flush effects

        // Should stay visible for 1000ms
        await vi.advanceTimersByTimeAsync(999);
        expect(result.showPendingMessage()).toBe(true);

        await vi.advanceTimersByTimeAsync(1);
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should handle multiple rapid validation cycles correctly', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // First validation - quick completion (no message shown)
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(100);
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(0); // Flush effects
        expect(result.showPendingMessage()).toBe(false);

        // Second validation - slow completion (message shown)
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(200);
        expect(result.showPendingMessage()).toBe(true);

        isPending.set(false);
        await vi.advanceTimersByTimeAsync(500);
        expect(result.showPendingMessage()).toBe(false);

        // Third validation - quick completion (no message shown)
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(50);
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(500);
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should cancel showAfter timeout if validation restarts during delay', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // Start first validation
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(150);

        // Restart validation (complete and start again)
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(0); // Flush effects
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(0); // Flush effects

        // Original timeout should be cancelled, new one starts
        await vi.advanceTimersByTimeAsync(100); // Total 250ms from first start, but only 100ms from restart
        expect(result.showPendingMessage()).toBe(false);

        // Advance to complete second delay
        await vi.advanceTimersByTimeAsync(100); // 200ms from restart
        expect(result.showPendingMessage()).toBe(true);
      });
    });

    it('should cancel minimumDisplay timeout if validation restarts', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // Show pending message
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(200);
        expect(result.showPendingMessage()).toBe(true);

        // Complete validation
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(100); // 100ms into minimum display

        // Restart validation - should cancel minimum display timeout
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(0); // Flush effects
        expect(result.showPendingMessage()).toBe(true);

        // Complete quickly
        await vi.advanceTimersByTimeAsync(100);
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(0); // Flush effects

        // Should still show because new validation was shown
        expect(result.showPendingMessage()).toBe(true);

        // Complete new minimum display
        await vi.advanceTimersByTimeAsync(500);
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should provide working cleanup function', () => {
      TestBed.runInInjectionContext(() => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // Start validation
        isPending.set(true);
        vi.advanceTimersByTime(100);

        // Call cleanup manually
        result.cleanup();

        // Advance past showAfter delay - message should not appear because cleanup was called
        vi.advanceTimersByTime(200);
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should handle cleanup during minimumDisplay timeout', () => {
      TestBed.runInInjectionContext(() => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // Show pending message
        isPending.set(true);
        vi.advanceTimersByTime(200);
        expect(result.showPendingMessage()).toBe(true);

        // Complete validation
        isPending.set(false);
        vi.advanceTimersByTime(100); // 100ms into minimum display

        // Call cleanup
        result.cleanup();

        // Message should remain true (cleanup doesn't reset the signal)
        // but advancing timers should not hide it (timeout was cleared)
        vi.advanceTimersByTime(1000);
        expect(result.showPendingMessage()).toBe(true);
      });
    });

    it('should work with custom options set to zero', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const options: DebouncedPendingStateOptions = {
          showAfter: 0,
          minimumDisplay: 0,
        };
        const result = createDebouncedPendingState(isPending, options);

        // Should show after 0ms delay (setTimeout with 0 still needs to execute)
        isPending.set(true);
        await vi.runAllTimersAsync(); // Run the 0ms timeout
        expect(result.showPendingMessage()).toBe(true);

        // Should hide after 0ms minimum
        isPending.set(false);
        await vi.runAllTimersAsync(); // Run the 0ms timeout
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should return readonly signal that cannot be modified externally', () => {
      TestBed.runInInjectionContext(() => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // The signal should be readonly (no .set method)
        expect((result.showPendingMessage as any).set).toBeUndefined();
      });
    });

    it('should handle long-running validations correctly', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // Start long validation
        isPending.set(true);

        // Show message after delay
        await vi.advanceTimersByTimeAsync(200);
        expect(result.showPendingMessage()).toBe(true);

        // Validation continues for a long time
        await vi.advanceTimersByTimeAsync(5000);
        expect(result.showPendingMessage()).toBe(true);

        // Finally complete
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(0); // Flush effects
        expect(result.showPendingMessage()).toBe(true);

        // Hide after minimum display
        await vi.advanceTimersByTimeAsync(500);
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should work correctly with all custom options', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const options: DebouncedPendingStateOptions = {
          showAfter: 100,
          minimumDisplay: 300,
        };
        const result = createDebouncedPendingState(isPending, options);

        // Show after custom delay
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(100);
        expect(result.showPendingMessage()).toBe(true);

        // Complete validation
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(0); // Flush effects

        // Stay visible for custom minimum
        await vi.advanceTimersByTimeAsync(299);
        expect(result.showPendingMessage()).toBe(true);

        await vi.advanceTimersByTimeAsync(1);
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should handle edge case: validation completes exactly at showAfter delay', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        isPending.set(true);
        await vi.advanceTimersByTimeAsync(200); // Exactly at showAfter
        expect(result.showPendingMessage()).toBe(true);

        // Complete immediately after showing
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(0); // Flush effects
        expect(result.showPendingMessage()).toBe(true);

        // Should respect minimum display
        await vi.advanceTimersByTimeAsync(500);
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    it('should handle state changes during component lifecycle', async () => {
      await TestBed.runInInjectionContext(async () => {
        const isPending = signal(false);
        const result = createDebouncedPendingState(isPending);

        // Simulate validation starting on component init
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(200);
        expect(result.showPendingMessage()).toBe(true);

        // Simulate validation completing before component destroy
        isPending.set(false);
        await vi.advanceTimersByTimeAsync(500);
        expect(result.showPendingMessage()).toBe(false);

        // Start another validation, then destroy before the show delay elapses.
        isPending.set(true);
        await vi.advanceTimersByTimeAsync(100);
        expect(vi.getTimerCount()).toBeGreaterThan(0);

        // Cleanup (simulating ngOnDestroy) must cancel the waiting timer.
        result.cleanup();
        expect(vi.getTimerCount()).toBe(0);

        await vi.runAllTimersAsync();
        expect(result.showPendingMessage()).toBe(false);
      });
    });

    describe('Signal<DebouncedPendingStateOptions> input (runtime-reactive)', () => {
      // The wrapper component forwards an `input()` accessor as the options
      // arg, so the function must read those timings reactively rather than
      // capturing them at construction. Regression coverage for issue #106.
      it('honors a Signal whose value changes BEFORE pending starts', async () => {
        await TestBed.runInInjectionContext(async () => {
          const isPending = signal(false);
          const opts = signal({ showAfter: 100, minimumDisplay: 50 });
          const result = createDebouncedPendingState(isPending, opts);

          // Bump the threshold while idle. A static-options implementation
          // would have captured 100ms at construction time and ignored this.
          opts.set({ showAfter: 1500, minimumDisplay: 50 });
          await vi.advanceTimersByTimeAsync(0);

          isPending.set(true);
          await vi.advanceTimersByTimeAsync(0);

          // Old 100ms has long passed; new 1500ms hasn't.
          await vi.advanceTimersByTimeAsync(400);
          expect(result.showPendingMessage()).toBe(false);

          // Past the new threshold → message must now be visible.
          await vi.advanceTimersByTimeAsync(1200);
          expect(result.showPendingMessage()).toBe(true);
        });
      });

      it('honors a Signal whose value changes DURING a pending cycle', async () => {
        await TestBed.runInInjectionContext(async () => {
          const isPending = signal(false);
          const opts = signal({ showAfter: 100, minimumDisplay: 50 });
          const result = createDebouncedPendingState(isPending, opts);

          isPending.set(true);
          await vi.advanceTimersByTimeAsync(50); // partway to original 100ms
          expect(result.showPendingMessage()).toBe(false);

          // Update options mid-flight; effect must restart the timer with
          // the new threshold rather than honoring the original.
          opts.set({ showAfter: 1000, minimumDisplay: 50 });
          await vi.advanceTimersByTimeAsync(0);

          // Crossing the original 100ms is no longer enough.
          await vi.advanceTimersByTimeAsync(100);
          expect(result.showPendingMessage()).toBe(false);

          // Cross the new 1000ms threshold from the restart point.
          await vi.advanceTimersByTimeAsync(1000);
          expect(result.showPendingMessage()).toBe(true);
        });
      });

      it('keeps active showAfter and minimumDisplay timers running when options emits an equal object', async () => {
        await TestBed.runInInjectionContext(async () => {
          const isPending = signal(false);
          const opts = signal({ showAfter: 200, minimumDisplay: 500 });
          const result = createDebouncedPendingState(isPending, opts);

          isPending.set(true);
          await vi.advanceTimersByTimeAsync(100);
          expect(result.showPendingMessage()).toBe(false);

          // New object identity with identical numbers (as produced by inline template bindings).
          opts.set({ showAfter: 200, minimumDisplay: 500 });
          await vi.advanceTimersByTimeAsync(100);
          expect(result.showPendingMessage()).toBe(true);

          isPending.set(false);
          await vi.advanceTimersByTimeAsync(250);
          expect(result.showPendingMessage()).toBe(true);

          // Another identical object during minimumDisplay must not reset the hide timer.
          opts.set({ showAfter: 200, minimumDisplay: 500 });
          await vi.advanceTimersByTimeAsync(250);
          expect(result.showPendingMessage()).toBe(false);
        });
      });

      it('does not re-run the effect when minimumDisplay clears showPendingMessage', async () => {
        await TestBed.runInInjectionContext(async () => {
          const isPending = signal(false);
          let reads = 0;
          const baseIsPending = () => {
            reads++;
            return isPending();
          };
          const trackedIsPending = Object.assign(baseIsPending, isPending);
          const result = createDebouncedPendingState(trackedIsPending, {
            showAfter: 100,
            minimumDisplay: 200,
          });

          isPending.set(true);
          await vi.advanceTimersByTimeAsync(100);
          expect(result.showPendingMessage()).toBe(true);

          isPending.set(false);
          await vi.advanceTimersByTimeAsync(0);
          const readsBeforeHide = reads;

          await vi.advanceTimersByTimeAsync(200);
          expect(result.showPendingMessage()).toBe(false);
          TestBed.tick();
          expect(reads).toBe(readsBeforeHide);
        });
      });

      it('applies updated minimumDisplay values when the options signal changes', async () => {
        await TestBed.runInInjectionContext(async () => {
          const isPending = signal(false);
          const opts = signal({ showAfter: 100, minimumDisplay: 200 });
          const result = createDebouncedPendingState(isPending, opts);

          isPending.set(true);
          await vi.advanceTimersByTimeAsync(100);
          expect(result.showPendingMessage()).toBe(true);

          isPending.set(false);
          await vi.advanceTimersByTimeAsync(100);
          expect(result.showPendingMessage()).toBe(true);

          // Extend minimumDisplay while the message is in its hold window.
          opts.set({ showAfter: 100, minimumDisplay: 600 });
          await vi.advanceTimersByTimeAsync(0);

          // Crossing the old 200ms window is no longer enough to hide it.
          await vi.advanceTimersByTimeAsync(200);
          expect(result.showPendingMessage()).toBe(true);

          // Crossing the new 600ms duration from the update hides it.
          await vi.advanceTimersByTimeAsync(400);
          expect(result.showPendingMessage()).toBe(false);
        });
      });
    });
  });
});
