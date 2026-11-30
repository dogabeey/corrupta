import { PoliticalOffices } from "../politics/political-offices.js";
import { PeopleSystem } from "./people-system.js";

export function createPeopleSystems(advisors, parties, provinces, snapshot) {
  if (snapshot !== undefined && (snapshot === null || typeof snapshot !== "object" || Array.isArray(snapshot))) throw new TypeError("Invalid office snapshot.");
  const defaults = { country: { nameKey: "country.turkey", capitalProvinceId: provinces.some(({ id }) => id === 39) ? 39 : null } };
  const offices = new PoliticalOffices({ ...(snapshot ?? defaults), people: advisors.people, parties, provinces });
  return { offices, people: new PeopleSystem(advisors, offices) };
}
