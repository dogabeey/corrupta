import test from "node:test";
import assert from "node:assert/strict";
import { groupMinorPartyShares } from "./party-distribution.js";

test("party display groups shares strictly below 0.3% into Other without changing historical results", () => {
  const distribution = [
    { partyId: "CHP", population: 9940, share: 0.994 },
    { partyId: "DEM", population: 30, share: 0.003 },
    { partyId: "TIP", population: 29, share: 0.0029 },
    { partyId: "TKP", population: 1, share: 0.0001 },
  ];
  const original = structuredClone(distribution);
  assert.deepEqual(groupMinorPartyShares(distribution), [
    ...distribution.slice(0, 2), { partyId: "OTHER", population: 30, share: 0.003 },
  ]);
  assert.deepEqual(distribution, original);
  assert.deepEqual(groupMinorPartyShares(distribution.slice(0, 2)), distribution.slice(0, 2));
  assert.deepEqual(groupMinorPartyShares([]), []);
});
