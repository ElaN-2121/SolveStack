const test = require("node:test");
const assert = require("node:assert/strict");
require("reflect-metadata");
const { ChallengesController } = require("../dist/challenges.controller");

test("challenge list combines filters and returns page metadata", async () => {
  const rows = [
    { id: "1", title: "Alpha", category: "WEB", difficulty: "EASY", status: "SOLVED" },
    { id: "2", title: "Alpha two", category: "WEB", difficulty: "EASY", status: "SOLVED" },
    { id: "3", title: "Other", category: "CRYPTO", difficulty: "HARD", status: "TODO" },
  ];
  const matches = (r, w) => (!w.category || r.category === w.category) &&
    (!w.difficulty || r.difficulty === w.difficulty) && (!w.status || r.status === w.status) &&
    (!w.title || r.title.toLowerCase().includes(w.title.contains.toLowerCase()));
  const controller = new ChallengesController({ challenge: {
    findMany: async ({ where, skip, take }) => rows.filter(r => matches(r, where)).slice(skip, skip + take),
    count: async ({ where }) => rows.filter(r => matches(r, where)).length,
  } });
  const result = await controller.list("test-user", "SOLVED", "WEB", "alpha", "EASY", "2", "1");
  assert.equal(result.total, 2);
  assert.equal(result.totalPages, 2);
  assert.equal(result.page, 2);
  assert.equal(result.items[0].id, "2");
});

test("recent solves requests a bounded solve-date ordering", async () => {
  let query;
  const controller = new ChallengesController({ challenge: {
    findMany: async q => { query = q; return []; },
  } });
  await controller.recent("test-user");
  assert.equal(query.take, 5);
  assert.deepEqual(query.orderBy[0], { solvedAt: "desc" });
});
