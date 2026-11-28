#nullable enable

using System;
using System.Collections.Generic;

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
    public const int PopulationPerGroup = 100_000;
}

public static class CitizenGroupGenerator
{
    public const int InitialGroupsPerCity = 5;

    private readonly record struct Range(float Minimum, float Maximum)
    {
        public float Sample(Random random) =>
            Minimum + (float)random.NextDouble() * (Maximum - Minimum);
    }

    private sealed record OccupationProfile(
        string Name,
        Range Wealth,
        Range Education,
        Range Partisanship);

    private sealed record WeightedValue<T>(T Value, int Weight);

    private static readonly WeightedValue<string>[] Parties =
    {
        new("BKP", 1),
        new("CXP", 1)
    };

    private static readonly WeightedValue<string>[] Ideologies =
    {
        new("Anarchy", 1),
        new("Authoritarianism", 1),
        new("Conservationism", 1),
        new("Centrism", 1),
        new("Liberalism", 1),
        new("Nationalism", 1),
        new("Religionism", 1),
        new("Republicanism", 1),
        new("Socialism", 1),
        new("Globalism", 1),
        new("Monarchism", 1),
        new("Militarism", 1)
    };

    private static readonly WeightedValue<OccupationProfile>[] Occupations =
    {
        new(new("Academician", new(45.848022f, 70.82398f), new(61.205517f, 100f), new(14.395642f, 63.12921f)), 1),
        new(new("Agricultural Laborer", new(0f, 11.1894865f), new(0f, 12.792565f), new(69.54152f, 99.358765f)), 1),
        new(new("Artist", new(0f, 100f), new(11.542155f, 54.151978f), new(18.916313f, 66.97659f)), 1),
        new(new("Blue Collar", new(14.716257f, 39.403656f), new(18.24303f, 39.724274f), new(60.564285f, 100f)), 1),
        new(new("Burouecrat", new(47.41905f, 82.36614f), new(22.090416f, 74.35075f), new(72.74768f, 100f)), 1),
        new(new("Business Elite", new(87.816605f, 100f), new(27.220264f, 100f), new(51.266434f, 100f)), 1),
        new(new("Business Owner", new(32.350113f, 69.86214f), new(16.960567f, 61.52613f), new(38.76243f, 93.267075f)), 1),
        new(new("Civil Service", new(13.11318f, 40.044888f), new(27.220264f, 66.65598f), new(14.427696f, 58.640594f)), 1),
        new(new("Education", new(19.236929f, 43.892277f), new(42.609814f, 86.53415f), new(5.418406f, 33.31196f)), 1),
        new(new("Forestry", new(0f, 24.975956f), new(0f, 15.036874f), new(50.304585f, 100f)), 1),
        new(new("Freelancer", new(0f, 33.632576f), new(17.281181f, 80.44245f), new(0f, 100f)), 1),
        new(new("Healthcare", new(31.740936f, 71.46521f), new(37.159348f, 79.15999f), new(6.3802524f, 55.75505f)), 1),
        new(new("Industrial Worker", new(0f, 28.182114f), new(0f, 21.7698f), new(63.12921f, 100f)), 1),
        new(new("Informal Laborer", new(0f, 26.89965f), new(0f, 21.128569f), new(20.487339f, 100f)), 1),
        new(new("Landlord", new(67.32926f, 100f), new(8.945177f, 56.07567f), new(64.41167f, 88.13722f)), 1),
        new(new("Logistics", new(8.977231f, 33.953194f), new(1.2504036f, 30.426422f), new(37.191402f, 91.022766f)), 1),
        new(new("Management", new(70.503365f, 100f), new(24.65534f, 83.32799f), new(29.817244f, 77.2363f)), 1),
        new(new("Retail", new(6.412306f, 28.823343f), new(0f, 18.88426f), new(17.954468f, 69.86214f)), 1),
        new(new("Scientist", new(42.289196f, 78.83937f), new(77.2363f, 100f), new(0f, 24.975956f)), 1),
        new(new("Security Force", new(9.907024f, 29.785189f), new(9.586409f, 40.044888f), new(73.06829f, 98.07631f)), 1),
        new(new("Transport", new(9.586409f, 32.350113f), new(0f, 19.846107f), new(55.434437f, 99.67939f)), 1),
        new(new("Underemployed", new(0f, 19.52549f), new(0f, 16.319336f), new(0f, 12.471949f)), 1),
        new(new("White Collar", new(31.099707f, 57.99936f), new(22.7637f, 66.65598f), new(16.99262f, 74.99198f)), 1)
    };

    public static List<CitizenGroup> Generate(int count, Random? random = null)
    {
        if (count < 0)
            throw new ArgumentOutOfRangeException(nameof(count));

        random ??= Random.Shared;
        var groups = new List<CitizenGroup>(count);
        for (var i = 0; i < count; i++)
        {
            var occupation = SelectWeighted(Occupations, random);
            groups.Add(new CitizenGroup(
                SelectWeighted(Parties, random),
                SelectWeighted(Ideologies, random),
                occupation.Name,
                occupation.Wealth.Sample(random),
                (float)random.NextDouble() * 100f,
                occupation.Education.Sample(random),
                occupation.Partisanship.Sample(random)));
        }

        return groups;
    }

    private static T SelectWeighted<T>(
        IReadOnlyList<WeightedValue<T>> values,
        Random random)
    {
        var totalWeight = 0;
        foreach (var value in values)
            totalWeight = checked(totalWeight + value.Weight);

        if (totalWeight <= 0)
            throw new InvalidOperationException("Citizen group choices need a positive total weight.");

        var selection = random.Next(totalWeight);
        foreach (var value in values)
        {
            if (selection < value.Weight)
                return value.Value;

            selection -= value.Weight;
        }

        throw new InvalidOperationException("Could not select a citizen group definition.");
    }
}
