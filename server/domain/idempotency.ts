export interface IdempotencyRepository {
  find<T>(scope: string, key: string): Promise<T | undefined>;
  save<T>(scope: string, key: string, value: T): Promise<T>;
}

const inFlightCommands = new Map<string, Promise<unknown>>();

export async function executeIdempotent<T>(
  repository: IdempotencyRepository,
  scope: string,
  key: string,
  command: () => Promise<T>,
): Promise<T> {
  const normalizedKey = key.trim();
  if (!normalizedKey) {
    throw new Error("Idempotency-Key is required");
  }

  const existing = await repository.find<T>(scope, normalizedKey);
  if (existing !== undefined) return existing;

  const commandKey = `${scope}:${normalizedKey}`;
  const inFlight = inFlightCommands.get(commandKey);
  if (inFlight) return inFlight as Promise<T>;

  const execution = command().then((result) =>
    repository.save(scope, normalizedKey, result),
  );
  inFlightCommands.set(commandKey, execution);

  try {
    return await execution;
  } finally {
    inFlightCommands.delete(commandKey);
  }
}
