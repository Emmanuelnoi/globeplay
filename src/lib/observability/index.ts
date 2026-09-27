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

export function configureObservability(adapter?: ObservabilityAdapter) {
  activeAdapter = adapter ?? disabledAdapter;
}

export function captureProductEvent(event: ProductEvent) {
  const safeEvent = productEventSchema.parse(event);
  activeAdapter.captureEvent(safeEvent);
}

export function captureProductError(
  error: unknown,
  context?: Readonly<Record<string, string>>,
) {
  activeAdapter.captureError(error, context);
}
