import test from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { SaveRepository } from "./save-repository.js";

test("manual slot persists between repository instances and replaces the previous save", async () => {
  const database = new IDBFactory();
  const firstSession = new SaveRepository(database);
  assert.equal(await firstSession.load(), null);
  const original = { schemaVersion: 1, wallet: 1000, citizens: [{ education: 42 }] };
  await firstSession.save(original);
  original.wallet = 0;
  const nextSession = new SaveRepository(database);
  assert.equal((await nextSession.load()).wallet, 1000);
  const loaded = await nextSession.load();
  loaded.citizens[0].education = 1;
  assert.equal((await nextSession.load()).citizens[0].education, 42);
  await nextSession.save({ schemaVersion: 1, wallet: 900 });
  assert.deepEqual(await firstSession.load(), { schemaVersion: 1, wallet: 900 });
});

test("failed writes preserve the last successful save and unavailable storage rejects", async () => {
  const repository = new SaveRepository(new IDBFactory());
  await repository.save({ wallet: 500 });
  await assert.rejects(() => repository.save({ invalid: () => {} }));
  assert.deepEqual(await repository.load(), { wallet: 500 });
  await assert.rejects(() => new SaveRepository(null).save({}));
  await assert.rejects(() => new SaveRepository(null).load());
});
