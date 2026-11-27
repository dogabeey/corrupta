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

    [JsonIgnore]
    public uint ColorKey { get; private set; }

    internal void SetColorKey(uint colorKey) => ColorKey = colorKey;
}

public sealed class ProvinceMap : IDisposable
{
    private const int OutlineThickness = 2;

    private readonly Texture2D _sourceTexture;
    private readonly Color[] _sourcePixels;
    private readonly Rectangle _provinceBounds;
    private readonly Dictionary<uint, CityMapDefinition> _citiesByColor;
    private readonly Dictionary<uint, Rectangle> _cityBoundsByColor;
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
        Dictionary<uint, Rectangle> cityBoundsByColor)
    {
        _sourceTexture = sourceTexture;
        _sourcePixels = sourcePixels;
        _provinceBounds = provinceBounds;
        _citiesByColor = citiesByColor;
        _cityBoundsByColor = cityBoundsByColor;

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

                provinceExtents[colorKey].Include(x, y);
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

        var bounds = new Rectangle(minX, minY, maxX - minX + 1, maxY - minY + 1);
        var cityBoundsByColor = provinceExtents.ToDictionary(
            entry => entry.Key,
            entry => new Rectangle(
                entry.Value.MinX - bounds.X,
                entry.Value.MinY - bounds.Y,
                entry.Value.MaxX - entry.Value.MinX + 1,
                entry.Value.MaxY - entry.Value.MinY + 1));
        return new ProvinceMap(
            graphicsDevice, sourceTexture, sourcePixels, bounds,
            citiesByColor, cityBoundsByColor);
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
            var textSize = font.MeasureString(city.Name);
            var maximumWidth = provinceBounds.Width * scaleX * 0.9f;
            var maximumHeight = provinceBounds.Height * scaleY * 0.8f;
            var textScale = Math.Min(
                0.8f,
                Math.Min(maximumWidth / textSize.X, maximumHeight / textSize.Y));
            if (textScale < 0.2f)
                continue;

            var center = new Vector2(
                destination.X + (provinceBounds.X + provinceBounds.Width / 2f) * scaleX,
                destination.Y + (provinceBounds.Y + provinceBounds.Height / 2f) * scaleY);
            var origin = textSize / 2f;
            spriteBatch.DrawString(
                font, city.Name, center + new Vector2(1, 1), Color.Black,
                0f, origin, textScale, SpriteEffects.None, 0f);
            spriteBatch.DrawString(
                font, city.Name, center, Color.White,
                0f, origin, textScale, SpriteEffects.None, 0f);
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

    private sealed class PixelBounds
    {
        public int MinX { get; private set; } = int.MaxValue;
        public int MinY { get; private set; } = int.MaxValue;
        public int MaxX { get; private set; } = -1;
        public int MaxY { get; private set; } = -1;
        public bool HasPixels => MaxX >= MinX && MaxY >= MinY;

        public void Include(int x, int y)
        {
            MinX = Math.Min(MinX, x);
            MinY = Math.Min(MinY, y);
            MaxX = Math.Max(MaxX, x);
            MaxY = Math.Max(MaxY, y);
        }
    }
}
