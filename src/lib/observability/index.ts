import {
  productEventSchema,
  type ObservabilityAdapter,
  type ProductEvent,
} from "./contracts";

const disabledAdapter: ObservabilityAdapter = {
  captureEvent: () => undefined,
  captureError: () => undefined,
};

let activeAdapter: ObservabilityAdapter = disabledAdapter;
let consent = false;

export function configureObservability(adapter?: ObservabilityAdapter) {
  activeAdapter = adapter ?? disabledAdapter;
  consent = false;
}

// Adapter registration, account sign-in, cloud sync and sharing are not consent.
// No provider is installed; a future opt-in UI must call this explicitly.
export function setObservabilityConsent(allowed: boolean) {
  consent = allowed === true;
}

export function captureProductEvent(event: ProductEvent) {
  const safeEvent = productEventSchema.parse(event);
  if (!consent) return;
  try {
    activeAdapter.captureEvent(safeEvent);
  } catch {
    // Optional telemetry must never interrupt a user's task.
  }
}

export function captureProductError(
  error: unknown,
  context?: Readonly<Record<string, string>>,
) {
  if (!consent) return;
  void error;
  try {
    // Incoming exception messages, stacks and arbitrary context can include
    // emails, URLs, tokens or answers. Forward only an allowlisted boundary.
    activeAdapter.captureError(new Error("Workspace operation failed"), {
      boundary: context?.boundary === "workspace" ? "workspace" : "unknown",
    });
  } catch {
    // A reporting outage must not break the error boundary.
  }
}
