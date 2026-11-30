import test from "node:test";
import assert from "node:assert/strict";
import { Advisor } from "./advisor.js";
import { AdvisorPool } from "./advisor-pool.js";
import { AdvisorSystem } from "./advisor-system.js";
import { createAdvisorSystem } from "./create-advisor-system.js";
import { ADVISOR_TYPES } from "./advisor-types.js";
import { catalogs } from "../localization/localization.js";
import { TurnAction } from "../simulation/turn-action.js";

const bonus = (target, value, extra = {}) => ({ target, value, ...extra });
const advisor = (id, extra = {}) => ({ id, typeId: "ChiefOfStaff", name: "Same Name", ...extra });
const person = (id, extra = {}) => ({ id, firstName: "Test", lastName: "Person", personalMoneyMinor: 100_000,
  baseStats: { Management: 20, Diplomacy: 30 }, ...extra });
const fixture = () => new AdvisorSystem({ people: [person("player"), person("other")], player: { personId: "player" },
  pool: { advisors: [advisor("a", { bonusEffects: [bonus("Management", 5)] }), advisor("b")] } });

test("the starting pool has 20 to 30 independent advisors covering all five localized roles", () => {
  const system = createAdvisorSystem({ random: () => 0.5 });
  assert.equal(system.availableAdvisors.length, 25);
  assert.equal(new Set(system.pool.advisors.map((entry) => entry.id)).size, 25);
  for (const typeId of Object.keys(ADVISOR_TYPES)) assert.equal(system.pool.ofType(typeId).length, 5);
  assert.equal(createAdvisorSystem({ random: () => 0 }).availableAdvisors.length, 20);
  assert.equal(createAdvisorSystem({ random: () => 0.999999 }).availableAdvisors.length, 30);
  assert.equal(system.person().personalMoneyMinor, 100_000);
  assert.equal(system.player.remainingAP, 10);
  assert.equal(system.turn, 0);
  for (const type of Object.values(ADVISOR_TYPES)) {
    assert.deepEqual(type.abilityIds, []);
    for (const catalog of Object.values(catalogs)) assert.ok(catalog[type.labelKey]);
  }
  assert.ok(system.pool.advisors.every((entry) => entry.portraitIndex === 15 && entry.costMultiplier === 1 && entry.bonusEffects.length === 1));
  assert.equal(system.pool.advisors[0].bonusEffects[0].occupationKey, "occupation.academician");
  assert.equal(system.evaluate(system.player.personId, "MonthlyPopularity", 10, { occupationKey: "occupation.academician" }), 10);
  system.assign(system.player.personId, system.pool.advisors[0].id);
  assert.equal(system.evaluate(system.player.personId, "MonthlyPopularity", 10, { occupationKey: "occupation.academician" }), 4);
  assert.equal(system.evaluate(system.player.personId, "MonthlyPopularity", 10, { occupationKey: "occupation.artist" }), 10);
});

test("each person has one slot per role and occupied-slot hiring never spends money", () => {
  const system = fixture();
  system.hire("a");
  const cash = system.person().personalMoneyMinor;
  assert.equal(system.hireStatus("b"), "occupied");
  assert.throws(() => system.hire("b"), /occupied/);
  assert.equal(system.person().personalMoneyMinor, cash);
  assert.throws(() => system.assign("player", "b"), /occupied/);
  assert.equal(system.availableAdvisors.length, 1);
  system.dismiss("a");
  assert.equal(system.hireStatus("b"), "available");
  system.hire("b");
  assert.equal(system.roster.forPerson("player")[0].id, "b");
});

test("salary quotes apply salary discounts, persist contracts and do not charge at hire", () => {
  const system = fixture();
  assert.equal(system.salaryQuote("a"), 2000);
  system.person().timedEffects.add(bonus("AdvisorSalaryReduction", 50, { operation: "Multiply" }), 1);
  assert.equal(system.salaryQuote("a"), 1000);
  const cost = system.quote("a");
  system.hire("a");
  assert.equal(system.person().personalMoneyMinor, 100_000 - cost);
  assert.equal(AdvisorSystem.fromJSON(JSON.parse(JSON.stringify(system))).salaryQuote("a"), 1000);
  assert.equal(new Advisor(advisor("salary", { salaryMultiplier: 1.05 })).salaryMinor(), 2100);
});

test("random generation supports legal counsel, empty effect pools, duplicate names and injected randomness", () => {
  const names = { male: ["Alex"], female: ["Alex"], last: ["Smith"] };
  const pool = new AdvisorPool();
  const low = pool.generate("LegalCounsel", { names, random: () => 0 });
  const high = pool.generate("LegalCounsel", { names, random: () => 0.999999 });
  assert.equal(low.name, high.name);
  assert.notEqual(low.id, high.id);
  assert.equal(low.portraitIndex, 0);
  assert.equal(high.portraitIndex, 29);
  assert.equal(low.costMultiplier, 0.8);
  assert.ok(high.apCostMultiplier < 1.2 && high.apCostMultiplier > 1.19);
  assert.deepEqual(low.bonusEffects, []);
  assert.equal(pool.byName("LegalCounsel", "Alex Smith"), low);
  assert.throws(() => pool.generate("ChiefOfStaff", { names, random: () => 1 }));
  assert.throws(() => pool.generate("Unknown", { names }));
  assert.throws(() => pool.add(low));
});

test("advisor costs preserve Unity whole-unit ceilings and positive-only effect price multipliers", () => {
  const entry = new Advisor(advisor("a", { costMultiplier: 0.805, bonusEffects: [
    bonus("Management", 1, { costMultiplier: 1.5 }), bonus("Wisdom", 1, { costMultiplier: 0 }),
    bonus("Speech", 1, { costMultiplier: -2 }),
  ] }));
  assert.equal(entry.costMinor(), 12_100);
  assert.throws(() => new Advisor(advisor("b", { costMultiplier: 0 })));
  assert.throws(() => new Advisor(advisor("b", { portraitIndex: 30 })));
  assert.throws(() => entry.costMinor(Number.MAX_SAFE_INTEGER));
});

test("hiring spends personal money once, transfers availability and applies assigned bonuses", () => {
  const system = fixture();
  const events = [];
  const unsubscribe = system.events.subscribe("advisors.changed", (event) => events.push(event));
  assert.equal(system.stat("player", "Management"), 20);
  system.hire("a");
  assert.equal(system.person().personalMoneyMinor, 90_000);
  assert.equal(system.availableAdvisors.length, 1);
  assert.equal(system.stat("player", "Management"), 25);
  const state = system.toJSON();
  assert.throws(() => system.hire("a"));
  assert.throws(() => system.assign("other", "a"));
  assert.deepEqual(system.toJSON(), state);
  assert.equal(system.assign("player", "a"), false);
  assert.equal(system.dismiss("a", "other"), false);
  assert.equal(system.dismiss("a"), true);
  assert.equal(system.stat("player", "Management"), 20);
  assert.equal(system.availableAdvisors.length, 2);
  assert.equal(system.person().personalMoneyMinor, 90_000);
  assert.equal(events.length, 2);
  unsubscribe();
  system.assign("other", "a");
  assert.equal(events.length, 2);
});

test("failed hiring is atomic and observer failures do not interrupt committed commands", () => {
  const system = fixture();
  system.person().spend(100_000);
  const before = system.toJSON();
  assert.throws(() => system.hire("a"), /Insufficient/);
  assert.throws(() => system.hire("missing"));
  assert.deepEqual(system.toJSON(), before);
  system.person().deposit(10_000);
  let notified = false;
  system.events.subscribe("advisors.changed", () => { throw new Error("Observer failed"); });
  system.events.subscribe("advisors.changed", () => { notified = true; });
  assert.doesNotThrow(() => system.hire("a"));
  assert.equal(notified, true);
  assert.equal(system.person().personalMoneyMinor, 0);
});

test("cost reductions come only from assigned and applicable active effects", () => {
  const system = fixture();
  system.person().timedEffects.add(bonus("AllCostReduction", 50, { operation: "Multiply" }), 1);
  system.person().timedEffects.add(bonus("AdvisorCostReduction", -100), 1);
  assert.equal(system.quote("a"), 4900);
  assert.equal(system.quote("a", "other"), 10_000);
  system.advanceTurn();
  assert.equal(system.quote("a"), 10_000);
});

test("save/load retains complete pool, duplicate-name identities, roster, timed effects and AP", () => {
  const system = fixture();
  system.assign("player", "a");
  system.assign("other", "b");
  system.person().timedEffects.add(bonus("Diplomacy", 7), 2);
  system.player.spendAP(3);
  system.advanceTurn();
  const saved = JSON.parse(JSON.stringify(system));
  const restored = AdvisorSystem.fromJSON(saved);
  assert.deepEqual(restored.toJSON(), saved);
  assert.equal(restored.pool.advisors.length, 2);
  assert.equal(restored.roster.forPerson("player")[0].id, "a");
  assert.equal(restored.roster.forPerson("other")[0].id, "b");
  assert.equal(restored.stat("player", "Diplomacy"), 37);
  assert.equal(restored.player.remainingAP, 7);
  restored.advanceTurn();
  assert.equal(restored.stat("player", "Diplomacy"), 30);
  assert.equal(system.stat("player", "Diplomacy"), 37);
  saved.people[0].firstName = "Tampered";
  saved.assignments.length = 0;
  assert.equal(restored.person().firstName, "Test");
  assert.equal(restored.roster.forPerson("player").length, 1);
  const added = restored.pool.generate("ChiefOfStaff", { names: { male: ["A"], female: ["B"], last: ["C"] }, random: () => 0.5 });
  assert.ok(!["a", "b"].includes(added.id));
});

test("invalid saves reject dangling references, duplicate assignments and malformed resources", () => {
  const state = fixture().toJSON();
  assert.throws(() => AdvisorSystem.fromJSON({ ...state, schemaVersion: 2 }));
  assert.throws(() => AdvisorSystem.fromJSON({ ...state, assignments: [{ personId: "player", advisorId: "missing" }] }));
  assert.throws(() => AdvisorSystem.fromJSON({ ...state, assignments: [{ personId: "player", advisorId: "a" }, { personId: "other", advisorId: "a" }] }));
  assert.throws(() => AdvisorSystem.fromJSON({ ...state, player: { personId: "missing" } }));
  assert.throws(() => AdvisorSystem.fromJSON({ ...state, people: [person("player", { personalMoneyMinor: -1 })] }));
  assert.throws(() => fixture().player.spendAP(11));
});

test("turn actions retain validated AP, duration and source/target execution contracts", () => {
  const action = new TurnAction({ id: "test", labelKey: "test.action", actionPointCost: 2, completionTime: 3,
    execute: (source, target) => `${source.id}:${target.id}` });
  assert.equal(action.execute({ id: "source" }, { id: "target" }), "source:target");
  assert.equal(action.actionPointCost, 2);
  assert.equal(action.completionTime, 3);
  assert.throws(() => new TurnAction({ id: "bad", labelKey: "test", actionPointCost: -1, completionTime: 0, execute() {} }));
});
