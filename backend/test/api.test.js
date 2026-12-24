// Runs the real app over HTTP with an in-memory stand-in for Prisma (no database needed).
const test = require("node:test");
const assert = require("node:assert");
require("reflect-metadata");

const servicePath = require.resolve("../dist/prisma/prisma.service");
const challenges = [];
const match = (row, where) => Object.entries(where).every(([k, v]) => {
  if (v && typeof v === "object") {
    if ("contains" in v) return String(row[k]).toLowerCase().includes(v.contains.toLowerCase());
    if ("not" in v) return row[k] != null;
  }
  return row[k] === v;
});
class PrismaService {
  account = {
    findUnique: async ({ where }) => ({ userId: "user-" + where.provider_providerAccountId.providerAccountId }),
  };
  challenge = {
    findMany: async ({ where, skip = 0, take }) => challenges.filter((c) => match(c, where)).slice(skip, take == null ? undefined : skip + take),
    count: async ({ where }) => challenges.filter((c) => match(c, where)).length,
    findFirst: async ({ where }) => challenges.find((c) => match(c, where)) ?? null,
    create: async ({ data }) => {
      const row = { id: "c" + challenges.length, status: "TODO", ...data };
      challenges.push(row);
      return row;
    },
    deleteMany: async ({ where }) => {
      const i = challenges.findIndex((c) => match(c, where));
      if (i >= 0) challenges.splice(i, 1);
      return { count: i >= 0 ? 1 : 0 };
    },
  };
}
const { Global, Module } = require("@nestjs/common");
class PrismaModule {}
Global()(PrismaModule);
Module({ providers: [PrismaService], exports: [PrismaService] })(PrismaModule);
require.cache[servicePath] = { id: servicePath, filename: servicePath, loaded: true, exports: { PrismaService, PrismaModule } };

const SECRET = "test-secret-that-is-at-least-32-characters";
process.env.BACKEND_AUTH_SECRET = SECRET;

test("API auth and user isolation", async () => {
  const { NestFactory } = require("@nestjs/core");
  const { SignJWT } = require("jose");
  const { AppModule } = require("../dist/app.module");
  const app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix("api");
  await app.listen(0);
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api`;

  const sign = (sub, secret = SECRET, exp = "60s") =>
    new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(sub)
      .setIssuer("solvestack-frontend")
      .setAudience("solvestack-backend")
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(new TextEncoder().encode(secret));
  const call = async (token, path, method = "GET", body) =>
    fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
    });

  try {
    for (const path of ["/me", "/challenges", "/settings", "/streak"]) {
      assert.equal((await call(null, path)).status, 401, path);
    }
    assert.equal((await call(await sign("a", "x".repeat(40)), "/challenges")).status, 401, "wrong secret");
    const past = Math.floor(Date.now() / 1000) - 10;
    assert.equal((await call(await sign("a", SECRET, past), "/challenges")).status, 401, "expired");

    const a = await sign("a");
    const b = await sign("b");
    const res = await call(a, "/challenges", "POST", { title: "SQL 101", userId: "user-b" });
    assert.equal(res.status, 201);
    const made = await res.json();
    assert.equal(made.userId, "user-a", "userId in the body is ignored");

    assert.equal((await call(b, `/challenges/${made.id}`)).status, 404);
    assert.equal((await call(b, `/challenges/${made.id}`, "PATCH", { status: "SOLVED" })).status, 404);
    assert.equal((await call(b, `/challenges/${made.id}`, "DELETE")).status, 404);
    assert.equal((await (await call(b, "/challenges")).json()).total, 0);
    assert.equal((await call(a, "/challenges?status=NOPE")).status, 400);
    assert.equal((await call(a, `/challenges/${made.id}`, "DELETE")).status, 204);
  } finally {
    await app.close();
  }
});
