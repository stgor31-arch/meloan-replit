import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

const originalNodeEnv = process.env.NODE_ENV;
const originalPublicAppUrl = process.env.PUBLIC_APP_URL;
const originalDatabaseUrl = process.env.DATABASE_URL;

let getOAuthCallbackUrl: (req: { protocol?: string; hostname: string }, provider: "yandex" | "vk") => string;
let validateOAuthPublicAppUrl: () => void;

beforeAll(async () => {
  process.env.DATABASE_URL ??= "postgres://test:test@localhost:5432/test";
  ({ getOAuthCallbackUrl, validateOAuthPublicAppUrl } = await import("./oauthProviders"));
});

afterAll(() => {
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabaseUrl;
});

afterEach(() => {
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;

  if (originalPublicAppUrl === undefined) delete process.env.PUBLIC_APP_URL;
  else process.env.PUBLIC_APP_URL = originalPublicAppUrl;
});

describe("OAuth callback URLs", () => {
  it("uses the production public app URL instead of the request hostname", () => {
    process.env.NODE_ENV = "production";
    process.env.PUBLIC_APP_URL = "https://meloan.ru";

    expect(getOAuthCallbackUrl({ hostname: "internal.local" }, "yandex"))
      .toBe("https://meloan.ru/api/auth/yandex/callback");
  });

  it("rejects a missing production public app URL", () => {
    process.env.NODE_ENV = "production";
    delete process.env.PUBLIC_APP_URL;

    expect(() => validateOAuthPublicAppUrl()).toThrow("PUBLIC_APP_URL");
  });

  it("removes a trailing slash from the public app URL", () => {
    process.env.NODE_ENV = "production";
    process.env.PUBLIC_APP_URL = "https://meloan.ru/";

    expect(getOAuthCallbackUrl({ hostname: "internal.local" }, "vk"))
      .toBe("https://meloan.ru/api/auth/vk/callback");
  });

  it.each([
    "https://example.com",
    "https://meloan.ru/other",
    "https://meloan.ru?source=test",
    "https://meloan.ru#section",
    "https://user:password@meloan.ru",
  ])("rejects a non-canonical production public app URL: %s", (publicAppUrl) => {
    process.env.NODE_ENV = "production";
    process.env.PUBLIC_APP_URL = publicAppUrl;

    expect(() => validateOAuthPublicAppUrl()).toThrow("PUBLIC_APP_URL");
  });

  it("uses the request hostname as a development fallback", () => {
    process.env.NODE_ENV = "development";
    delete process.env.PUBLIC_APP_URL;

    expect(getOAuthCallbackUrl({ protocol: "http", hostname: "localhost:5000" }, "yandex"))
      .toBe("http://localhost:5000/api/auth/yandex/callback");
  });
});
