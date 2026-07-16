export function getTestDatabaseUrl(): string {
  const databaseUrl = process.env.TEST_DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("TEST_DATABASE_URL is required for database integration tests");
  }

  if (!/meloan.*test|test.*meloan/i.test(databaseUrl)) {
    throw new Error("TEST_DATABASE_URL must point to a clearly named test database");
  }

  return databaseUrl;
}
