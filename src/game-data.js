import { PLAYABLE_PARTY_IDS } from "./politics/party-definitions.js";
import { ELECTORAL_IDEOLOGY_PROFILES } from "./politics/electoral-ideology-profiles.js";

export const OCCUPATION_KEYS = Object.freeze([
  "occupation.academician",
  "occupation.agricultural_laborer",
  "occupation.artist",
  "occupation.blue_collar",
  "occupation.bureaucrat",
  "occupation.business_elite",
  "occupation.business_owner",
  "occupation.civil_service",
  "occupation.education",
  "occupation.forestry",
  "occupation.freelancer",
  "occupation.healthcare",
  "occupation.industrial_worker",
  "occupation.informal_laborer",
  "occupation.landlord",
  "occupation.logistics",
  "occupation.management",
  "occupation.retail",
  "occupation.scientist",
  "occupation.security_force",
  "occupation.transport",
  "occupation.underemployed",
  "occupation.white_collar",
]);

export const IDEOLOGY_STYLES = Object.freeze({
  Conservationism: { labelKey: "ideology.Conservationism", color: "#f3a449" },
  Republicanism: { labelKey: "ideology.Republicanism", color: "#eb6570" },
  Nationalism: { labelKey: "ideology.Nationalism", color: "#63a5eb" },
  Socialism: { labelKey: "ideology.Socialism", color: "#b080e0" },
  Autonomism: { labelKey: "ideology.Autonomism", color: "#49b9a6" },
  Religionism: { labelKey: "ideology.Religionism", color: "#6cc38f" },
  Centrism: { labelKey: "ideology.Centrism", color: "#decf79" },
  Anarchy: { labelKey: "ideology.Anarchy", color: "#9fa9b8" },
  Authoritarianism: { labelKey: "ideology.Authoritarianism", color: "#b45c47" },
  Liberalism: { labelKey: "ideology.Liberalism", color: "#50cdce" },
  Globalism: { labelKey: "ideology.Globalism", color: "#6e80d8" },
  Monarchism: { labelKey: "ideology.Monarchism", color: "#d683bc" },
  Militarism: { labelKey: "ideology.Militarism", color: "#8ba060" },
});

export const POPULATION_PER_GROUP = 100_000;

export function generateCitizenGroups(population, partyVotes, random = Math.random) {
  if (!Number.isSafeInteger(population) || population <= 0) {
    throw new RangeError("Population must be a positive safe integer.");
  }
  if (!partyVotes || typeof partyVotes !== "object") {
    throw new TypeError("Party vote totals are required.");
  }

  const parties = Object.keys(ELECTORAL_IDEOLOGY_PROFILES);
  const voteKeys = Object.keys(partyVotes);
  if (
    voteKeys.length !== parties.length ||
    parties.some((party) => !Object.hasOwn(partyVotes, party)) ||
    voteKeys.some((party) => !Object.hasOwn(ELECTORAL_IDEOLOGY_PROFILES, party)) ||
    voteKeys.some((party) => !Number.isSafeInteger(partyVotes[party]) || partyVotes[party] < 0)
  ) {
    throw new TypeError("Expected all nine nonnegative party vote totals.");
  }

  const votesByIdeology = new Map();
  for (const [party, votes] of Object.entries(partyVotes)) {
    for (const [ideology, weight] of Object.entries(ELECTORAL_IDEOLOGY_PROFILES[party])) {
      votesByIdeology.set(ideology, (votesByIdeology.get(ideology) ?? 0) + votes * weight);
    }
  }
  const ideologyVotes = [...votesByIdeology]
    .map(([ideology, votes]) => ({ ideology, votes }))
    .sort((left, right) => left.ideology.localeCompare(right.ideology, "en"));
  const totalVotes = ideologyVotes.reduce((sum, entry) => sum + entry.votes, 0);
  if (totalVotes <= 0) {
    throw new TypeError("Party votes must have a positive total.");
  }

  // Integer arithmetic keeps largest remainders exact for populous provinces.
  const numerators = ideologyVotes.map(({ votes }) => BigInt(population) * BigInt(votes));
  const denominator = BigInt(totalVotes);
  const sizes = numerators.map((numerator) => Number(numerator / denominator));
  const remaining = population - sizes.reduce((sum, size) => sum + size, 0);
  const remainders = ideologyVotes
    .map((_, index) => ({ index, remainder: numerators[index] % denominator }))
    .sort((left, right) =>
      left.remainder === right.remainder
        ? left.index - right.index
        : left.remainder > right.remainder ? -1 : 1,
    );
  for (const entry of remainders.slice(0, remaining)) {
    sizes[entry.index]++;
  }

  const groups = [];
  for (let index = 0; index < sizes.length; index++) {
    const ideology = ideologyVotes[index].ideology;
    for (let left = sizes[index]; left > 0; ) {
      const groupPopulation = Math.min(left, POPULATION_PER_GROUP);
      groups.push({
        party: PLAYABLE_PARTY_IDS[Math.floor(random() * PLAYABLE_PARTY_IDS.length)],
        ideology,
        occupationKey: OCCUPATION_KEYS[Math.floor(random() * OCCUPATION_KEYS.length)],
        wealth: random() * 100,
        happiness: random() * 100,
        education: random() * 100,
        partisanship: random() * 100,
        population: groupPopulation,
      });
      left -= groupPopulation;
    }
  }
  return groups;
}

export function calculateCityStatistics(groups) {
  const population = groups.reduce((sum, group) => sum + group.population, 0);
  if (population <= 0) {
    return {
      population: 0,
      wealth: 0,
      happiness: 0,
      education: 0,
      partisanship: 0,
      ideologies: [],
    };
  }

  const weightedAverage = (property) =>
    groups.reduce((sum, group) => sum + group.population * group[property], 0) / population;
  const populationByIdeology = new Map();
  for (const group of groups) {
    populationByIdeology.set(
      group.ideology,
      (populationByIdeology.get(group.ideology) ?? 0) + group.population,
    );
  }

  const ideologies = [...populationByIdeology]
    .map(([ideology, ideologyPopulation]) => ({
      ideology,
      population: ideologyPopulation,
      share: ideologyPopulation / population,
    }))
    .sort(
      (left, right) =>
        right.population - left.population || left.ideology.localeCompare(right.ideology, "en"),
    );

  return {
    population,
    wealth: weightedAverage("wealth"),
    happiness: weightedAverage("happiness"),
    education: weightedAverage("education"),
    partisanship: weightedAverage("partisanship"),
    ideologies,
  };
}

export function initializeProvinces(definitions, random = Math.random) {
  if (!Array.isArray(definitions) || definitions.length === 0) {
    throw new TypeError("No city map definitions found.");
  }

  const ids = new Set();
  const colors = new Set();
  return definitions.map((city) => {
    if (!Number.isSafeInteger(city.id) || city.id <= 0 || ids.has(city.id)) {
      throw new TypeError(`Invalid or duplicate city ID '${city.id}'.`);
    }
    ids.add(city.id);

    if (!/^[\da-fA-F]{6}$/.test(city.color)) {
      throw new TypeError(`Invalid RGB color '${city.color}' for city ${city.id}.`);
    }
    const color = Number.parseInt(city.color, 16);
    if (colors.has(color)) {
      throw new TypeError(`Duplicate map color '#${city.color}' in city definitions.`);
    }
    colors.add(color);

    return {
      ...city,
      colorKey: color,
      citizenGroups: generateCitizenGroups(city.population, city.partyVotes, random),
    };
  });
}
