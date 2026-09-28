interface DisposableResource {
  dispose(): void;
}

export class GlobeResourceRegistry {
  private readonly resources = new Set<DisposableResource>();
  private readonly cleanups: Array<() => void> = [];
  private disposed = false;

  track<T extends DisposableResource>(resource: T): T {
    if (this.disposed) {
      resource.dispose();
      return resource;
    }
    this.resources.add(resource);
    return resource;
  }

  addCleanup(cleanup: () => void) {
    if (this.disposed) {
      cleanup();
      return;
    }
    this.cleanups.push(cleanup);
  }

  dispose() {
    if (this.disposed) return [];
    this.disposed = true;
    const errors: unknown[] = [];

    for (const cleanup of [...this.cleanups].reverse()) {
      try {
        cleanup();
      } catch (error) {
        errors.push(error);
      }
    }

    for (const resource of [...this.resources].reverse()) {
      try {
        resource.dispose();
      } catch (error) {
        errors.push(error);
      }
    }

    this.cleanups.length = 0;
    this.resources.clear();
    return errors;
  }
}
