import test from "node:test";
import assert from "node:assert/strict";
import { Person } from "./person.js";
import { PERSON_TITLES } from "./person-titles.js";
import { createAdvisorSystem } from "../advisors/create-advisor-system.js";
import { createPeopleSystems } from "./create-people-systems.js";
import { createPoliticalParties } from "../politics/party-definitions.js";
import { catalogs } from "../localization/localization.js";
import legacy from "./data/unity-people.json" with { type: "json" };

function fixture() {
  const advisors = createAdvisorSystem({ random: () => 0.5 });
  const parties = createPoliticalParties();
  const provinces = [{ id: 39, mayorId: null, governorId: null }];
  return { advisors, parties, provinces, ...createPeopleSystems(advisors, parties, provinces) };
}

test("Unity person assets preserve their stable IDs, identity and serialized attributes", () => {
  const { people, advisors } = fixture();
  assert.equal(legacy.sourceCommit, "52c5e4237e566d66b99885ca61fb398e99d1d33c");
  assert.equal(people.records, advisors.people);
  assert.equal(people.byLegacyId(1), people.player);
  assert.equal(people.byLegacyId(0).ideologyId, "Religionism");
  assert.equal(people.byLegacyId(0).fame, legacy.people.find((person) => person.legacyId === 0).fame);
  assert.equal(people.player.fullName, "Thousand Alley Thunder");
  for (const title of Object.values(PERSON_TITLES)) {
    assert.ok(catalogs.en[title.labelKey]);
    assert.ok(catalogs.tr[title.labelKey]);
  }
  assert.throws(() => people.register({ ...people.player.toJSON(), id: "duplicate" }));
  assert.throws(() => people.controller("missing"));
  assert.throws(() => people.byLegacyId(null));
});

test("person profile and stat commands validate atomically, clamp deltas and persist", () => {
  const person = new Person({ id: "p", firstName: "A", lastName: "B" });
  person.updateProfile({ age: 42, fame: 65, corruption: 4, ideologyId: "Autonomism" });
  const before = person.toJSON();
  assert.throws(() => person.updateProfile({ firstName: "Changed", fame: 101 }));
  assert.deepEqual(person.toJSON(), before);
  assert.throws(() => person.updateProfile({ id: "new" }));
  assert.throws(() => person.updateProfile({ ideologyId: "missing" }));
  person.setBaseStat("Management", 80);
  person.changeBaseStat("Management", 30);
  assert.equal(person.baseStats.Management, 100);
  person.changeBaseStat("Management", -150);
  assert.equal(person.baseStats.Management, 0);
  assert.throws(() => person.setBaseStat("Unknown", 1));
  assert.throws(() => person.setBaseStat("Wisdom", NaN));
  assert.deepEqual(new Person(JSON.parse(JSON.stringify(person))).toJSON(), person.toJSON());
});

test("controllers share the wallet, roster, scoped bonuses and timed lifecycle with advisors", () => {
  const { people, advisors } = fixture();
  const controller = people.controller(people.player.id);
  assert.equal(controller, people.controller(people.player.id));
  controller.setBaseStat("Management", 20);
  controller.updateProfile({ ideologyId: "Autonomism" });
  controller.addTimedEffect({ target: "Management", value: 5, scope: 2, ideologyId: "Autonomism" }, 1);
  assert.equal(controller.Management, 25);
  advisors.advanceTurn();
  assert.equal(controller.Management, 20);
  controller.addAdvisor(advisors.availableAdvisors[0].id);
  assert.equal(controller.advisors.length, 1);
  controller.clearAdvisors();
  assert.equal(controller.advisors.length, 0);
  let notifications = 0;
  advisors.events.subscribe("advisors.changed", () => notifications++);
  controller.spend(1234);
  controller.deposit(100);
  assert.equal(people.player.personalMoneyMinor, 98866);
  assert.equal(notifications, 2);
  assert.throws(() => controller.spend(1000000));
  assert.equal(people.player.personalMoneyMinor, 98866);
  people.setPlayer(people.byLegacyId(0).id, 7);
  assert.equal(advisors.person(), people.byLegacyId(0));
  assert.equal(advisors.player.remainingAP, 7);
  assert.throws(() => people.setPlayer("missing"));
  assert.throws(() => people.setPlayer(controller.personId, -1));
  assert.equal(people.player, people.byLegacyId(0));
});

test("live person titles preserve office precedence and handle vacancies and succession", () => {
  const { people, offices, parties, provinces } = fixture();
  const id = people.player.id;
  const other = people.byLegacyId(0).id;
  assert.equal(people.player.getTitle(offices), "Freelance");
  offices.setDeputies("BKP", [id]);
  assert.equal(people.player.getTitle(offices), "Deputy");
  offices.appointMayor(39, id);
  assert.equal(people.player.getTitle(offices), "Mayor");
  offices.setViceChairperson("BKP", id);
  assert.equal(people.player.getTitle(offices), "PartyViceLeader");
  offices.appointChairperson("BKP", id, "2024-01-01");
  assert.equal(people.player.getTitle(offices), "PartyLeader");
  offices.setParliamentAdmin(id);
  assert.equal(people.player.getTitle(offices), "ParliamentAdmin");
  offices.formGovernment({ id: "government.1", majorityPartyId: "BKP", presidentId: other, vicePresidentId: id, startedOn: "2024-01-01" });
  assert.equal(people.player.getTitle(offices), "VicePresident");
  offices.formGovernment({ id: "government.2", majorityPartyId: "BKP", presidentId: id, startedOn: "2025-01-01", cabinet: [{ id: "education", labelKey: "metric.education", ministerId: other, areaOfInterest: "baseEducation" }] });
  assert.equal(offices.governments[0].isActive, false);
  assert.equal(offices.governments[0].endedOn, "2025-01-01");
  assert.equal(people.player.getTitle(offices), "President");
  assert.equal(people.player.titlePresentation(offices).countryNameKey, "country.turkey");
  const before = offices.toJSON();
  assert.throws(() => offices.formGovernment({ id: "invalid", majorityPartyId: "BKP", presidentId: "missing", startedOn: "2026-01-01" }));
  assert.deepEqual(offices.toJSON(), before);
  offices.endGovernment("2025-02-01");
  assert.equal(offices.activeGovernment, null);
  assert.equal(people.player.getTitle(offices), "ParliamentAdmin");
  offices.appointGovernor(39, other);
  assert.equal(provinces[0].governorId, other);
  assert.equal(parties.get("BKP").parliamentSeats, 1);
  assert.throws(() => offices.setDeputies("CXP", [id]));
  assert.throws(() => offices.appointMayor(39, "missing"));
});
