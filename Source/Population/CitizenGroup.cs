#nullable enable

using System;
using System.Collections.Generic;
using System.Linq;

namespace CorruptaMonoGame;

public sealed record CitizenGroup(
    string Party,
    string Ideology,
    string Occupation,
    float Wealth,
    float Happiness,
    float Education,
    float Partisanship)
{
    // Maximum size; the last group in each ideology may be smaller.
    public const int PopulationPerGroup = 100_000;
    public int Population { get; init; } = PopulationPerGroup;
}

public static class CitizenGroupGenerator
{
    // These are gameplay approximations of the parties on the 2023 ballot.
    private static readonly IReadOnlyDictionary<string, string> PartyIdeologies =
        new Dictionary<string, string>
        {
            ["AKP"] = "Conservationism",
            ["CHP"] = "Republicanism",
            ["MHP"] = "Nationalism",
            ["IYI"] = "Nationalism",
            ["YSP"] = "Socialism",
            ["YRP"] = "Religionism",
            ["ZAFER"] = "Nationalism",
            ["TIP"] = "Socialism",
            ["OTHER"] = "Centrism"
        };

    private static readonly string[] Occupations =
    {
        "Academician",
        "Agricultural Laborer",
        "Artist",
        "Blue Collar",
        "Burouecrat",
        "Business Elite",
        "Business Owner",
        "Civil Service",
        "Education",
        "Forestry",
        "Freelancer",
        "Healthcare",
        "Industrial Worker",
        "Informal Laborer",
        "Landlord",
        "Logistics",
        "Management",
        "Retail",
        "Scientist",
        "Security Force",
        "Transport",
        "Underemployed",
        "White Collar",
    };

    public static List<CitizenGroup> Generate(
        int population, IReadOnlyDictionary<string, int> partyVotes, Random? random = null)
    {
        if (population <= 0)
            throw new ArgumentOutOfRangeException(nameof(population));
        ArgumentNullException.ThrowIfNull(partyVotes);
        if (partyVotes.Count != PartyIdeologies.Count ||
            partyVotes.Any(p => !PartyIdeologies.ContainsKey(p.Key) || p.Value < 0))
            throw new ArgumentException("Expected all nine nonnegative party vote totals.", nameof(partyVotes));

        var ideologyVotes = partyVotes.GroupBy(p => PartyIdeologies[p.Key])
            .Select(g => (Ideology: g.Key, Votes: g.Sum(p => (long)p.Value)))
            .OrderBy(g => g.Ideology, StringComparer.Ordinal).ToArray();
        var totalVotes = ideologyVotes.Sum(g => g.Votes);
        if (totalVotes <= 0)
            throw new ArgumentException("Party votes must have a positive total.", nameof(partyVotes));

        // Largest remainders allocate every resident exactly once, with <1 person
        // error per ideology. Population/ideology stay stable across game launches.
        var sizes = ideologyVotes.Select(g => (int)(population * g.Votes / totalVotes)).ToArray();
        var remaining = population - sizes.Sum();
        foreach (var index in Enumerable.Range(0, sizes.Length)
            .OrderByDescending(i => population * ideologyVotes[i].Votes % totalVotes)
            .ThenBy(i => i).Take(remaining))
            sizes[index]++;

        random ??= Random.Shared;
        var groups = new List<CitizenGroup>();
        for (var i = 0; i < sizes.Length; i++)
        {
            for (var left = sizes[i]; left > 0; left -= Math.Min(left, CitizenGroup.PopulationPerGroup))
            {
                groups.Add(new CitizenGroup(
                    random.Next(2) == 0 ? "BKP" : "CXP",
                    ideologyVotes[i].Ideology,
                    Occupations[random.Next(Occupations.Length)],
                    (float)random.NextDouble() * 100f,
                    (float)random.NextDouble() * 100f,
                    (float)random.NextDouble() * 100f,
                    (float)random.NextDouble() * 100f)
                {
                    Population = Math.Min(left, CitizenGroup.PopulationPerGroup)
                });
            }
        }

        return groups;
    }
}
