export const PERSON_TITLES = Object.freeze(Object.fromEntries([
  "President", "VicePresident", "ParliamentAdmin", "Deputy", "PartyLeader", "PartyViceLeader", "Mayor", "Councilor", "Advisor", "Freelance",
].map((id) => [id, Object.freeze({ id, labelKey: `person.title.${id}` })])));

// Preserve Unity's precedence and derive titles from live office holders, never translated names.
export function resolvePersonTitle(personId, offices) {
  const government = offices.activeGovernment;
  if (government?.presidentId === personId) return "President";
  if (government?.vicePresidentId === personId) return "VicePresident";
  if (offices.parliament.adminId === personId) return "ParliamentAdmin";
  if ([...offices.parties.values()].some((party) => party.currentChairpersonId === personId)) return "PartyLeader";
  if ([...offices.parties.values()].some((party) => party.viceChairpersonId === personId)) return "PartyViceLeader";
  if (offices.provinces.some((city) => city.mayorId === personId)) return "Mayor";
  // Unity declared Deputy but omitted its already-stored party deputy lists from GetTitle().
  if ([...offices.parties.values()].some((party) => party.deputyIds.includes(personId))) return "Deputy";
  return "Freelance";
}
