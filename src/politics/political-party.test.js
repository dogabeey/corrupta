import test from "node:test";
import assert from "node:assert/strict";
import { PoliticalParty } from "./political-party.js";
import { createPoliticalParties, PLAYABLE_PARTY_IDS } from "./party-definitions.js";
import { generateCitizenGroups } from "../game-data.js";
import { ELECTORAL_IDEOLOGY_PROFILES } from "./electoral-ideology-profiles.js";
import { catalogs } from "../localization/localization.js";

const definition = {
  id: "TEST", nameKey: "party.test.name", abbreviationKey: "party.test.abbreviation",
  foundedOn: "2000-01-01", founderIds: ["person.founder"],
  ideologyIds: ["Centrism"], treasuryMinor: 10000,
};

test("chairperson succession preserves founder and dated leadership history, including vacancies", () => {
  const party = new PoliticalParty(definition);
  assert.equal(party.currentChairpersonId, null);
  party.appointChairperson("person.founder", "2000-01-01");
  party.appointChairperson("person.successor", "2005-06-01");
  assert.equal(party.currentChairpersonId, "person.successor");
  assert.deepEqual(party.formerChairpersonIds, ["person.founder"]);
  assert.deepEqual(party.chairpersonTerms[0], {
    personId: "person.founder", startedOn: "2000-01-01", endedOn: "2005-06-01",
  });
  party.endChairpersonTerm("2008-01-01");
  assert.equal(party.currentChairpersonId, null);
  party.appointChairperson("person.founder", "2010-01-01");
  assert.equal(party.chairpersonTerms.length, 3);
  assert.deepEqual(party.founderIds, ["person.founder"]);
  const history = party.chairpersonTerms;
  history[0].personId = "changed";
  assert.equal(party.chairpersonTerms[0].personId, "person.founder");
});

test("invalid dates and out-of-order leadership changes leave current leadership intact", () => {
  const party = new PoliticalParty(definition);
  assert.throws(() => party.appointChairperson("person.a", "1999-01-01"), RangeError);
  assert.throws(() => party.appointChairperson("person.a", "2001-02-29"), RangeError);
  party.appointChairperson("person.a", "2000-02-29");
  assert.throws(() => party.endChairpersonTerm("2000-01-01"), RangeError);
  assert.throws(() => party.appointChairperson("person.b", "2000-01-01"), RangeError);
  assert.equal(party.currentChairpersonId, "person.a");
  assert.equal(party.chairpersonTerms.length, 1);
  assert.throws(() => new PoliticalParty({ ...definition, chairpersonTerms: [
    { personId: "person.a", startedOn: "2000-01-01", endedOn: "2005-01-01" },
    { personId: "person.b", startedOn: "2004-01-01", endedOn: null },
  ] }), RangeError);
});

test("treasury uses integer minor units and rejects overdrafts, invalid amounts and overflow", () => {
  const party = new PoliticalParty(definition);
  party.deposit(250);
  party.spend(125);
  assert.equal(party.treasuryMinor, 10125);
  for (const amount of [-1, 0.5, NaN, Infinity]) {
    assert.throws(() => party.deposit(amount), RangeError);
    assert.throws(() => party.spend(amount), RangeError);
  }
  assert.throws(() => party.spend(20000), RangeError);
  assert.throws(() => party.deposit(Number.MAX_SAFE_INTEGER), RangeError);
  assert.equal(party.treasuryMinor, 10125);
});

test("party state round-trips through JSON with independent history and validated metadata", () => {
  const party = new PoliticalParty({ ...definition, memberCount: 1200, parliamentSeats: 4, headquartersProvinceId: 6 });
  party.appointChairperson("person.a", "2000-01-01");
  party.appointChairperson("person.b", "2001-01-01");
  const restored = new PoliticalParty(JSON.parse(JSON.stringify(party)));
  assert.deepEqual(restored.toJSON(), party.toJSON());
  restored.spend(500);
  restored.endChairpersonTerm("2002-01-01");
  assert.equal(party.treasuryMinor, 10000);
  assert.equal(party.currentChairpersonId, "person.b");
  assert.throws(() => new PoliticalParty({ ...definition, memberCount: -1 }), RangeError);
  assert.throws(() => new PoliticalParty({ ...definition, parliamentSeats: 0.5 }), RangeError);
});

test("citizen groups reference initialized parties and both languages cover their name keys", () => {
  const parties = createPoliticalParties();
  assert.deepEqual([...parties.keys()], [...PLAYABLE_PARTY_IDS]);
  for (const party of parties.values()) {
    assert.ok(party instanceof PoliticalParty);
    for (const catalog of Object.values(catalogs)) {
      assert.ok(Object.hasOwn(catalog, party.nameKey));
      assert.ok(Object.hasOwn(catalog, party.abbreviationKey));
    }
  }
  const votes = Object.fromEntries(Object.keys(ELECTORAL_IDEOLOGY_PROFILES).map((id) => [id, 1]));
  for (const value of [0.25, 0.75]) {
    const groups = generateCitizenGroups(1000, votes, () => value);
    assert.ok(groups.every((group) => parties.has(group.party)));
  }
  parties.get("BKP").deposit(500);
  assert.equal(createPoliticalParties().get("BKP").treasuryMinor, 0);
});
