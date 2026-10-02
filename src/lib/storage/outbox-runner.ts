import type { OutboxRepository } from "./progress-writer";
import type { OutboxOperation } from "./schemas";

export const MAX_DELIVERY_ATTEMPTS = 5;
export function retryDelay(attempt: number): number {
  return Math.min(300_000, 1_000 * 2 ** Math.max(0, attempt - 1));
}
export interface OutboxTransport {
  /** Must include authenticated account eligibility; being online is not enough. */
  isAvailable(): boolean;
  send(operation: OutboxOperation): Promise<{ idempotencyKey: string }>;
}
export function createOutboxRunner(
  repository: OutboxRepository,
  transport: OutboxTransport,
  options: {
    now?: () => number;
    onChange?: () => void;
    onError?: () => void;
  } = {},
) {
  const now = options.now ?? Date.now;
  let online = false,
    disposed = false,
    running = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function clearTimer() {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  }
  async function run() {
    clearTimer();
    if (disposed || running || !online || !transport.isAvailable()) return;
    running = true;
    try {
      for (const operation of await repository.list()) {
        if (disposed || !online || !transport.isAvailable()) break;
        if (
          operation.attempts >= MAX_DELIVERY_ATTEMPTS ||
          (operation.nextAttemptAt &&
            Date.parse(operation.nextAttemptAt) > now())
        )
          continue;
        try {
          const receipt = await transport.send(operation);
          // A real matching receipt is the only reason to remove a queued write.
          await repository.acknowledge(operation, receipt.idempotencyKey);
        } catch {
          const attempts = operation.attempts + 1;
          await repository.fail(
            operation,
            attempts >= MAX_DELIVERY_ATTEMPTS
              ? null
              : new Date(now() + retryDelay(attempts)).toISOString(),
          );
        }
        options.onChange?.();
      }
      if (!disposed && online && transport.isAvailable()) {
        const times = (await repository.list())
          .filter((item) => item.attempts < MAX_DELIVERY_ATTEMPTS)
          .map((item) =>
            item.nextAttemptAt ? Date.parse(item.nextAttemptAt) : now(),
          );
        if (times.length)
          timer = setTimeout(
            () => {
              void run();
            },
            Math.max(100, Math.min(...times) - now()),
          );
      }
    } catch {
      options.onError?.();
    } finally {
      running = false;
    }
  }
  return {
    setOnline(value: boolean) {
      online = value;
      if (online) void run();
      else clearTimer();
    },
    /** Call on auth restoration or new queued writes; retries still respect nextAttemptAt. */
    wake: run,
    dispose() {
      disposed = true;
      clearTimer();
    },
  };
}
