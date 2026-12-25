/** A failed call to a model provider; `status` is the HTTP code when there was one. */
export class ProviderError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "ProviderError";
  }
}

/** The visitor pressed stop or closed the page. */
export class StoppedError extends Error {
  constructor() {
    super("stopped by the visitor");
    this.name = "StoppedError";
  }
}

export const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));
