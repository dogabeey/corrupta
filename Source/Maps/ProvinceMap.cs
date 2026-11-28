using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

#nullable enable

namespace CorruptaMonoGame;

public sealed class CityMapDefinition
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("color")]
    public string ColorHex { get; set; } = string.Empty;

    [JsonPropertyName("population")]
    public int InitialPopulation { get; set; }

    [JsonPropertyName("partyVotes")]
    public Dictionary<string, int> PartyVotes { get; set; } = new();

    [JsonIgnore]
    public uint ColorKey { get; private set; }

    [JsonIgnore]
    public IReadOnlyList<CitizenGroup> CitizenGroups { get; private set; } =
        Array.Empty<CitizenGroup>();

    [JsonIgnore]
    public long Population =>
        CitizenGroups.Sum(group => (long)group.Population);

    internal void SetColorKey(uint colorKey) => ColorKey = colorKey;
    internal void InitializeCitizenGroups(Random random) =>
        CitizenGroups = CitizenGroupGenerator.Generate(InitialPopulation, PartyVotes, random);
}

public sealed class ProvinceMap : IDisposable
{
    private const int OutlineThickness = 2;
    private const int LabelLayoutCacheVersion = 1;

    private readonly Texture2D _sourceTexture;
    private readonly Color[] _sourcePixels;
    private readonly Rectangle _provinceBounds;
    private readonly Dictionary<uint, CityMapDefinition> _citiesByColor;
    private readonly Dictionary<uint, Rectangle> _cityBoundsByColor;
    private readonly Dictionary<uint, LabelEndpoints> _cityLabelEndpointsByColor;
    private readonly Texture2D _displayTexture;
    private readonly Texture2D _highlightTexture;
    private CityMapDefinition? _selectedCity;

    public IReadOnlyCollection<CityMapDefinition> Cities => _citiesByColor.Values;
    public CityMapDefinition? SelectedCity => _selectedCity;

    private ProvinceMap(
        GraphicsDevice graphicsDevice,
        Texture2D sourceTexture,
        Color[] sourcePixels,
        Rectangle provinceBounds,
        Dictionary<uint, CityMapDefinition> citiesByColor,
        Dictionary<uint, Rectangle> cityBoundsByColor,
        Dictionary<uint, LabelEndpoints> cityLabelEndpointsByColor)
    {
        _sourceTexture = sourceTexture;
        _sourcePixels = sourcePixels;
        _provinceBounds = provinceBounds;
        _citiesByColor = citiesByColor;
        _cityBoundsByColor = cityBoundsByColor;
        _cityLabelEndpointsByColor = cityLabelEndpointsByColor;

        var displayPixels = new Color[provinceBounds.Width * provinceBounds.Height];
        for (var y = 0; y < provinceBounds.Height; y++)
        {
            for (var x = 0; x < provinceBounds.Width; x++)
            {
                var sourcePixel = sourcePixels[
                    (provinceBounds.Y + y) * sourceTexture.Width + provinceBounds.X + x];
                if (sourcePixel.A != 0 &&
                    citiesByColor.ContainsKey(GetColorKey(sourcePixel)))
                    displayPixels[y * provinceBounds.Width + x] = sourcePixel;
                else
                    displayPixels[y * provinceBounds.Width + x] = Color.Transparent;
            }
        }

        _displayTexture = new Texture2D(
            graphicsDevice, provinceBounds.Width, provinceBounds.Height);
        _displayTexture.SetData(displayPixels);

        _highlightTexture = new Texture2D(
            graphicsDevice, provinceBounds.Width, provinceBounds.Height);
        _highlightTexture.SetData(new Color[displayPixels.Length]);
    }

    public static IReadOnlyList<CityMapDefinition> LoadDefinitions()
    {
        var path = Path.Combine(
            AppContext.BaseDirectory, "Content", "Maps", "cities.json");
        using var stream = File.OpenRead(path);
        var definitions = JsonSerializer.Deserialize<List<CityMapDefinition>>(stream);
        if (definitions is null || definitions.Count == 0)
            throw new InvalidDataException($"No city map definitions found in '{path}'.");

        var ids = new HashSet<int>();
        var colors = new HashSet<uint>();
        var random = new Random();
        foreach (var definition in definitions)
        {
            if (definition.Id <= 0 || !ids.Add(definition.Id))
                throw new InvalidDataException(
                    $"Invalid or duplicate city ID '{definition.Id}' in '{path}'.");

            if (definition.ColorHex.Length != 6 ||
                !uint.TryParse(
                    definition.ColorHex,
                    NumberStyles.HexNumber,
                    CultureInfo.InvariantCulture,
                    out var colorKey))
            {
                throw new InvalidDataException(
                    $"Invalid RGB color '{definition.ColorHex}' for city {definition.Id} in '{path}'.");
            }

            if (!colors.Add(colorKey))
                throw new InvalidDataException(
                    $"Duplicate map color '#{definition.ColorHex}' in '{path}'.");

            definition.SetColorKey(colorKey);
            definition.InitializeCitizenGroups(random);
        }

        return definitions;
    }

    public static ProvinceMap Create(
        GraphicsDevice graphicsDevice,
        Texture2D sourceTexture,
        IReadOnlyList<CityMapDefinition> definitions)
    {
        var citiesByColor = definitions.ToDictionary(city => city.ColorKey);
        var sourcePixels = new Color[sourceTexture.Width * sourceTexture.Height];
        sourceTexture.GetData(sourcePixels);
        var labelCachePath = GetLabelLayoutCachePath();
        var cachedLabelEndpoints = LoadLabelEndpoints(
            labelCachePath, sourceTexture.Width, sourceTexture.Height,
            sourcePixels, definitions);

        var minX = sourceTexture.Width;
        var minY = sourceTexture.Height;
        var maxX = -1;
        var maxY = -1;
        var provinceExtents = citiesByColor.Keys.ToDictionary(
            colorKey => colorKey, _ => new PixelBounds());
        for (var y = 0; y < sourceTexture.Height; y++)
        {
            for (var x = 0; x < sourceTexture.Width; x++)
            {
                var pixel = sourcePixels[y * sourceTexture.Width + x];
                var colorKey = GetColorKey(pixel);
                if (pixel.A == 0 || !citiesByColor.ContainsKey(colorKey))
                    continue;

                provinceExtents[colorKey].Include(
                    x, y, calculateHorizontalBounds: cachedLabelEndpoints is null);
                minX = Math.Min(minX, x);
                minY = Math.Min(minY, y);
                maxX = Math.Max(maxX, x);
                maxY = Math.Max(maxY, y);
            }
        }

        if (maxX < minX || maxY < minY)
            throw new InvalidDataException(
                "The province map image contains none of the RGB colors in cities.json.");

        var missingCity = definitions.FirstOrDefault(
            city => !provinceExtents[city.ColorKey].HasPixels);
        if (missingCity is not null)
            throw new InvalidDataException(
                $"The province map image does not contain color '#{missingCity.ColorHex}' for city {missingCity.Id}.");

        Dictionary<uint, LabelEndpoints> labelEndpointsByColor;
        if (cachedLabelEndpoints is null)
        {
            labelEndpointsByColor = provinceExtents.ToDictionary(
                entry => entry.Key,
                entry => new LabelEndpoints(
                    entry.Value.MinX, entry.Value.MinXY,
                    entry.Value.MaxX, entry.Value.MaxXY));
            SaveLabelEndpoints(
                labelCachePath, sourceTexture.Width, sourceTexture.Height,
                citiesByColor, labelEndpointsByColor);
        }
        else
        {
            labelEndpointsByColor = cachedLabelEndpoints;
        }

        var bounds = new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1);
        var cityBoundsByColor = provinceExtents.ToDictionary(
            entry => entry.Key,
            entry => new Rectangle(
                labelEndpointsByColor[entry.Key].StartX - bounds.X,
                entry.Value.MinY - bounds.Y,
                labelEndpointsByColor[entry.Key].Width,
                entry.Value.MaxY - entry.Value.MinY + 1));
        var localLabelEndpointsByColor = labelEndpointsByColor.ToDictionary(
            entry => entry.Key,
            entry => new LabelEndpoints(
                entry.Value.StartX - bounds.X,
                entry.Value.StartY - bounds.Y,
                entry.Value.EndX - bounds.X,
                entry.Value.EndY - bounds.Y));
        return new ProvinceMap(
            graphicsDevice, sourceTexture, sourcePixels, bounds,
            citiesByColor, cityBoundsByColor, localLabelEndpointsByColor);
    }

    public Rectangle GetDestinationRectangle(Viewport viewport, int margin = 24)
    {
        var availableWidth = Math.Max(1, viewport.Width - margin * 2);
        var availableHeight = Math.Max(1, viewport.Height - margin * 2);
        var scale = Math.Min(
            (float)availableWidth / _provinceBounds.Width,
            (float)availableHeight / _provinceBounds.Height);
        var width = Math.Max(1, (int)(_provinceBounds.Width * scale));
        var height = Math.Max(1, (int)(_provinceBounds.Height * scale));

        return new Rectangle(
            viewport.X + (viewport.Width - width) / 2,
            viewport.Y + (viewport.Height - height) / 2,
            width,
            height);
    }

    public bool TrySelect(
        Point screenPosition,
        Rectangle destination,
        out CityMapDefinition? city)
    {
        city = null;
        if (!destination.Contains(screenPosition))
            return false;

        var x = Math.Min(
            _provinceBounds.Width - 1,
            (screenPosition.X - destination.X) * _provinceBounds.Width / destination.Width);
        var y = Math.Min(
            _provinceBounds.Height - 1,
            (screenPosition.Y - destination.Y) * _provinceBounds.Height / destination.Height);
        var sourceIndex =
            (_provinceBounds.Y + y) * _sourceTexture.Width + _provinceBounds.X + x;
        var pixel = _sourcePixels[sourceIndex];
        if (pixel.A == 0 || !_citiesByColor.TryGetValue(GetColorKey(pixel), out city))
            return false;

        if (_selectedCity?.Id != city.Id)
        {
            _selectedCity = city;
            UpdateHighlight(city.ColorKey);
        }

        return true;
    }

    public void Draw(SpriteBatch spriteBatch, Rectangle destination)
    {
        spriteBatch.Draw(_displayTexture, destination, Color.White);
        if (_selectedCity is not null)
            spriteBatch.Draw(_highlightTexture, destination, Color.White);
    }

    public void DrawCityNames(
        SpriteBatch spriteBatch,
        SpriteFont font,
        Rectangle destination)
    {
        var scaleX = (float)destination.Width / _provinceBounds.Width;
        var scaleY = (float)destination.Height / _provinceBounds.Height;
        foreach (var city in _citiesByColor.Values)
        {
            if (string.IsNullOrWhiteSpace(city.Name))
                continue;

            var provinceBounds = _cityBoundsByColor[city.ColorKey];
            var labelEndpoints = _cityLabelEndpointsByColor[city.ColorKey];
            var textSize = font.MeasureString(city.Name);
            var rotation = MathF.Atan2(
                (labelEndpoints.EndY - labelEndpoints.StartY) * scaleY,
                (labelEndpoints.EndX - labelEndpoints.StartX) * scaleX);
            var absoluteCosine = MathF.Abs(MathF.Cos(rotation));
            var absoluteSine = MathF.Abs(MathF.Sin(rotation));
            var rotatedTextWidth =
                absoluteCosine * textSize.X + absoluteSine * textSize.Y;
            var rotatedTextHeight =
                absoluteSine * textSize.X + absoluteCosine * textSize.Y;
            var centerY = (labelEndpoints.StartY + labelEndpoints.EndY + 1) / 2f;
            var availableHeight = 2f * Math.Min(
                centerY - provinceBounds.Y,
                provinceBounds.Y + provinceBounds.Height - centerY);
            var maximumWidth = labelEndpoints.Width * scaleX * 0.9f;
            var maximumHeight = Math.Min(
                provinceBounds.Height * 0.8f,
                availableHeight * 0.8f) * scaleY;
            var textScale = Math.Min(
                0.8f,
                Math.Min(
                    maximumWidth / rotatedTextWidth,
                    maximumHeight / rotatedTextHeight));
            if (textScale < 0.2f)
                continue;

            var center = new Vector2(
                destination.X + (labelEndpoints.StartX + labelEndpoints.EndX + 1) / 2f * scaleX,
                destination.Y + centerY * scaleY);
            var origin = textSize / 2f;
            spriteBatch.DrawString(
                font, city.Name, center + new Vector2(1, 1), Color.Black,
                rotation, origin, textScale, SpriteEffects.None, 0f);
            spriteBatch.DrawString(
                font, city.Name, center, Color.White,
                rotation, origin, textScale, SpriteEffects.None, 0f);
        }
    }

    public void Dispose()
    {
        _displayTexture.Dispose();
        _highlightTexture.Dispose();
    }

    private void UpdateHighlight(uint selectedColor)
    {
        var pixels = new Color[_provinceBounds.Width * _provinceBounds.Height];
        var inverseRed = (byte)(255 - ((selectedColor >> 16) & 0xFF));
        var inverseGreen = (byte)(255 - ((selectedColor >> 8) & 0xFF));
        var inverseBlue = (byte)(255 - (selectedColor & 0xFF));
        var outlineColor = new Color(inverseRed, inverseGreen, inverseBlue);
        var hatchColor = Color.FromNonPremultiplied(
            inverseRed, inverseGreen, inverseBlue, 48);

        for (var y = 0; y < _provinceBounds.Height; y++)
        {
            for (var x = 0; x < _provinceBounds.Width; x++)
            {
                var sourceX = _provinceBounds.X + x;
                var sourceY = _provinceBounds.Y + y;
                var sourceIndex = sourceY * _sourceTexture.Width + sourceX;
                var pixel = _sourcePixels[sourceIndex];
                if (pixel.A == 0 || GetColorKey(pixel) != selectedColor)
                    continue;

                var displayIndex = y * _provinceBounds.Width + x;
                if (IsProvinceBoundary(sourceX, sourceY, selectedColor))
                    pixels[displayIndex] = outlineColor;
                else if ((sourceX + sourceY) % 12 == 0)
                    pixels[displayIndex] = hatchColor;
            }
        }

        _highlightTexture.SetData(pixels);
    }

    private bool IsProvinceBoundary(int x, int y, uint selectedColor)
    {
        for (var offsetY = -OutlineThickness; offsetY <= OutlineThickness; offsetY++)
        {
            for (var offsetX = -OutlineThickness; offsetX <= OutlineThickness; offsetX++)
            {
                if ((offsetX != 0 || offsetY != 0) &&
                    IsOutsideProvince(x + offsetX, y + offsetY, selectedColor))
                    return true;
            }
        }

        return false;
    }

    private bool IsOutsideProvince(int x, int y, uint selectedColor)
    {
        if (x < 0 || y < 0 || x >= _sourceTexture.Width || y >= _sourceTexture.Height)
            return true;

        var pixel = _sourcePixels[y * _sourceTexture.Width + x];
        return pixel.A == 0 || GetColorKey(pixel) != selectedColor;
    }

    private static uint GetColorKey(Color color) =>
        ((uint)color.R << 16) | ((uint)color.G << 8) | color.B;

    private static string GetLabelLayoutCachePath()
    {
        var localApplicationData = Environment.GetFolderPath(
            Environment.SpecialFolder.LocalApplicationData);
        if (string.IsNullOrWhiteSpace(localApplicationData))
            throw new InvalidOperationException(
                "The local application data directory is unavailable.");

        return Path.Combine(
            localApplicationData, "CorruptaMonoGame", "city-label-layouts.json");
    }

    private static Dictionary<uint, LabelEndpoints>? LoadLabelEndpoints(
        string cachePath,
        int mapWidth,
        int mapHeight,
        Color[] sourcePixels,
        IReadOnlyList<CityMapDefinition> definitions)
    {
        if (!File.Exists(cachePath))
            return null;

        try
        {
            using var document = JsonDocument.Parse(File.ReadAllText(cachePath));
            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object ||
                !TryReadInt(root, "version", out var version) ||
                version != LabelLayoutCacheVersion ||
                !TryReadInt(root, "mapWidth", out var cachedWidth) ||
                cachedWidth != mapWidth ||
                !TryReadInt(root, "mapHeight", out var cachedHeight) ||
                cachedHeight != mapHeight ||
                !root.TryGetProperty("cities", out var cachedCities) ||
                cachedCities.ValueKind != JsonValueKind.Object ||
                cachedCities.EnumerateObject().Count() != definitions.Count)
            {
                return null;
            }

            var endpointsByColor = new Dictionary<uint, LabelEndpoints>();
            foreach (var city in definitions)
            {
                var cityId = city.Id.ToString(CultureInfo.InvariantCulture);
                if (!cachedCities.TryGetProperty(cityId, out var cachedCity) ||
                    !TryReadInt(cachedCity, "startX", out var startX) ||
                    !TryReadInt(cachedCity, "startY", out var startY) ||
                    !TryReadInt(cachedCity, "endX", out var endX) ||
                    !TryReadInt(cachedCity, "endY", out var endY) ||
                    startX < 0 || endX < startX || endX >= mapWidth ||
                    startY < 0 || startY >= mapHeight ||
                    endY < 0 || endY >= mapHeight)
                {
                    return null;
                }

                var startPixel = sourcePixels[startY * mapWidth + startX];
                var endPixel = sourcePixels[endY * mapWidth + endX];
                if (startPixel.A == 0 || GetColorKey(startPixel) != city.ColorKey ||
                    endPixel.A == 0 || GetColorKey(endPixel) != city.ColorKey)
                    return null;

                endpointsByColor.Add(
                    city.ColorKey,
                    new LabelEndpoints(startX, startY, endX, endY));
            }

            return endpointsByColor;
        }
        catch (JsonException exception)
        {
            throw new InvalidDataException(
                $"The city label layout cache '{cachePath}' contains invalid JSON.",
                exception);
        }
    }

    private static bool TryReadInt(
        JsonElement element,
        string propertyName,
        out int value)
    {
        value = 0;
        return element.ValueKind == JsonValueKind.Object &&
            element.TryGetProperty(propertyName, out var property) &&
            property.ValueKind == JsonValueKind.Number &&
            property.TryGetInt32(out value);
    }

    private static void SaveLabelEndpoints(
        string cachePath,
        int mapWidth,
        int mapHeight,
        Dictionary<uint, CityMapDefinition> citiesByColor,
        Dictionary<uint, LabelEndpoints> endpointsByColor)
    {
        var directory = Path.GetDirectoryName(cachePath);
        if (string.IsNullOrEmpty(directory))
            throw new InvalidOperationException(
                $"Unable to determine the directory for '{cachePath}'.");

        Directory.CreateDirectory(directory);
        var cache = new
        {
            version = LabelLayoutCacheVersion,
            mapWidth,
            mapHeight,
            cities = endpointsByColor.ToDictionary(
                entry => citiesByColor[entry.Key].Id,
                entry => new
                {
                    startX = entry.Value.StartX,
                    endX = entry.Value.EndX,
                    startY = entry.Value.StartY,
                    endY = entry.Value.EndY
                })
        };
        var temporaryPath = $"{cachePath}.{Guid.NewGuid():N}.tmp";
        File.WriteAllText(temporaryPath, JsonSerializer.Serialize(
            cache, new JsonSerializerOptions { WriteIndented = true }));
        File.Move(temporaryPath, cachePath, overwrite: true);
    }

    private readonly record struct LabelEndpoints(
        int StartX, int StartY, int EndX, int EndY)
    {
        public int Width => EndX - StartX + 1;
    }

    private sealed class PixelBounds
    {
        public int MinX { get; private set; } = int.MaxValue;
        public int MinY { get; private set; } = int.MaxValue;
        public int MaxX { get; private set; } = -1;
        public int MaxY { get; private set; } = -1;
        public int MinXY { get; private set; } = -1;
        public int MaxXY { get; private set; } = -1;
        public bool HasPixels => MaxY >= MinY;

        public void Include(int x, int y, bool calculateHorizontalBounds)
        {
            MinY = Math.Min(MinY, y);
            MaxY = Math.Max(MaxY, y);
            if (calculateHorizontalBounds)
            {
                if (x < MinX)
                    MinXY = y;
                if (x > MaxX)
                    MaxXY = y;
                MinX = Math.Min(MinX, x);
                MaxX = Math.Max(MaxX, x);
            }
        }
    }
}
