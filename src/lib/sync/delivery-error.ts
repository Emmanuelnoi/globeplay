export class DeliveryError extends Error {
  constructor(public readonly kind: "auth" | "conflict" | "temporary") {
    super(
      kind === "auth"
        ? "Account changed or unavailable; progress retained locally"
        : kind === "conflict"
          ? "Cloud progress conflict; local history retained"
          : "Progress delivery failed; keep pending operation",
    );
  }
}
