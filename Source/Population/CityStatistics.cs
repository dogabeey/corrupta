#nullable enable

using System;
using System.Collections.Generic;
using System.Linq;

namespace CorruptaMonoGame;

public sealed record IdeologyShare(string Ideology, long Population, double Share);

public sealed record CityStatistics(
    long Population, double Wealth, double Happiness, double Education,
    double Partisanship, IReadOnlyList<IdeologyShare> Ideologies)
{
    public static CityStatistics Calculate(IReadOnlyList<CitizenGroup> groups)
    {
        var population = groups.Sum(g => (long)g.Population);
        if (population <= 0)
            return new(0, 0, 0, 0, 0, Array.Empty<IdeologyShare>());

        double Average(Func<CitizenGroup, float> value) =>
            groups.Sum(g => (double)g.Population * value(g)) / population;

        var ideologies = groups.GroupBy(g => g.Ideology)
            .Select(g => (Ideology: g.Key, Population: g.Sum(x => (long)x.Population)))
            .Where(g => g.Population > 0)
            .OrderByDescending(g => g.Population)
            .ThenBy(g => g.Ideology, StringComparer.Ordinal)
            .Select(g => new IdeologyShare(g.Ideology, g.Population, (double)g.Population / population))
            .ToArray();

        return new(population, Average(g => g.Wealth), Average(g => g.Happiness),
            Average(g => g.Education), Average(g => g.Partisanship), ideologies);
    }
}
