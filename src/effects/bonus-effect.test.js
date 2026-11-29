import test from "node:test";
import assert from "node:assert/strict";
import { BonusEffect, BONUS_SCOPE, evaluateBonuses, collectBonuses } from "./bonus-effect.js";
import { TimedBonusEffects } from "./timed-bonus-effects.js";

test("bonus evaluation adds first then multiplies percentage factors independent of ordering", () => {
  const effects = [
    new BonusEffect({ target: "Management", operation: "Multiply", value: 150 }),
    new BonusEffect({ target: "Management", value: 10 }),
    new BonusEffect({ target: "Management", operation: "Multiply", value: 80 }),
    new BonusEffect({ target: "Diplomacy", value: 99 }),
  ];
  assert.equal(evaluateBonuses(40, effects, "Management"), 60);
  assert.equal(evaluateBonuses(40, [...effects].reverse(), "Management"), 60);
  assert.deepEqual(collectBonuses([null, {}, { bonusEffects: effects }]), effects);
  assert.deepEqual(collectBonuses(null), []);
});

test("combined scope flags require all stable occupation, ideology and province IDs to match", () => {
  const effect = new BonusEffect({ target: "Speech", value: 5, scope: BONUS_SCOPE.Occupation | BONUS_SCOPE.Ideology | BONUS_SCOPE.Province,
    occupationKey: "occupation.academician", ideologyId: "Autonomism", provinceId: 3 });
  const context = { occupationKey: "occupation.academician", ideologyId: "Autonomism", provinceId: 3 };
  assert.equal(effect.appliesTo(context), true);
  for (const field of Object.keys(context)) assert.equal(effect.appliesTo({ ...context, [field]: null }), false);
  const missing = new BonusEffect({ target: "Speech", value: 5, scope: BONUS_SCOPE.Ideology });
  assert.equal(missing.appliesTo(), false);
  assert.equal(new BonusEffect({ target: "Speech", value: 5 }).appliesTo(), true);
  assert.throws(() => new BonusEffect({ target: "Speech", value: Infinity }));
  assert.throws(() => new BonusEffect({ target: "Speech", value: 1, scope: 8 }));
  assert.throws(() => new BonusEffect({ target: "Wrong", value: 1 }));
});

test("timed effects expire exactly after their specified number of explicit turns", () => {
  const effects = new TimedBonusEffects();
  effects.add({ target: "Wisdom", value: 5 }, 2);
  effects.add({ target: "Wisdom", value: 2 }, 1);
  assert.equal(evaluateBonuses(10, effects.bonusEffects, "Wisdom"), 17);
  effects.advanceTurn();
  assert.equal(evaluateBonuses(10, effects.bonusEffects, "Wisdom"), 15);
  const restored = new TimedBonusEffects(JSON.parse(JSON.stringify(effects)));
  restored.advanceTurn();
  assert.deepEqual(restored.bonusEffects, []);
  assert.equal(effects.bonusEffects.length, 1);
  assert.throws(() => effects.add({ target: "Wisdom", value: 1 }, 0));
});
