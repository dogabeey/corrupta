#nullable enable

using System;
using System.Globalization;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;

namespace CorruptaMonoGame;

public sealed class ProvinceInfoPanel : IDisposable
{
    private static readonly CultureInfo Turkish = CultureInfo.GetCultureInfo("tr-TR");
    private static readonly Color Muted = new(150, 167, 182);
    private static readonly Color Accent = new(105, 218, 192);
    private readonly GraphicsDevice _device;
    private readonly Texture2D _pixel;
    private Texture2D? _pie;
    private CityMapDefinition? _city;
    private CityStatistics? _statistics;
    private float _progress;
    private bool _open;

    public bool IsOpen => _open;

    public ProvinceInfoPanel(GraphicsDevice device)
    {
        _device = device;
        _pixel = new Texture2D(device, 1, 1);
        _pixel.SetData(new[] { Color.White });
    }

    public void Show(CityMapDefinition city)
    {
        _open = true;
        _city = city;
        _statistics = CityStatistics.Calculate(city.CitizenGroups);
        RebuildPie(_statistics);
    }

    public void Close() => _open = false;

    public void Update(GameTime time)
    {
        var step = (float)time.ElapsedGameTime.TotalSeconds / 0.22f;
        _progress = Math.Clamp(_progress + (_open ? step : -step), 0f, 1f);
    }

    private float Scale(Viewport viewport) => Math.Min(1f,
        Math.Min(Math.Max(1, viewport.Height - 32) / 720f, viewport.Width / 380f));

    private float Ease => _progress * _progress * (3f - 2f * _progress);

    public int ReservedWidth(Viewport viewport) => (int)(376 * Scale(viewport) * Ease);

    private Vector2 Origin(Viewport viewport) =>
        new(viewport.Width - 360 * Scale(viewport) * Ease,
            (viewport.Height - 720 * Scale(viewport)) / 2f);

    // Consume panel clicks so they cannot select a province underneath it.
    public bool HandleClick(Point point, Viewport viewport)
    {
        if (_progress <= 0f)
            return false;
        var origin = Origin(viewport);
        var scale = Scale(viewport);
        var local = (point.ToVector2() - origin) / scale;
        if (local.X < 0 || local.X >= 360 || local.Y < 0 || local.Y >= 720)
            return false;
        if (local.X >= 304 && local.Y <= 64)
            Close();
        return true;
    }

    public void Draw(SpriteBatch batch, SpriteFont font, Viewport viewport)
    {
        if (_progress <= 0f || _city is null || _statistics is null)
            return;
        var origin = Origin(viewport);
        var scale = Scale(viewport);
        void Box(float x, float y, float w, float h, Color color) => batch.Draw(_pixel,
            new Rectangle((int)(origin.X + x * scale), (int)(origin.Y + y * scale),
                Math.Max(1, (int)(w * scale)), Math.Max(1, (int)(h * scale))), color);
        void Text(string text, float x, float y, float size, Color color, float maxWidth = 312)
        {
            var textScale = Math.Min(size / font.LineSpacing, maxWidth / Math.Max(1, font.MeasureString(text).X));
            batch.DrawString(font, text, origin + new Vector2(x, y) * scale, color,
                0f, Vector2.Zero, textScale * scale, SpriteEffects.None, 0f);
        }
        void Right(string text, float right, float y, float size, Color color)
        {
            var textScale = size / font.LineSpacing;
            Text(text, right - font.MeasureString(text).X * textScale, y, size, color);
        }
        void Metric(string label, double value, float y)
        {
            Text(label, 24, y, 17, Muted);
            Right(value.ToString("N1", Turkish) + " / 100", 336, y, 17, Color.White);
            Box(24, y + 27, 312, 3, new Color(43, 57, 69));
            Box(24, y + 27, 312 * (float)Math.Clamp(value / 100, 0, 1), 3, Accent);
        }

        Box(-8, 0, 8, 720, Color.Black * 0.18f);
        Box(0, 0, 360, 720, new Color(28, 37, 46));
        Box(0, 0, 3, 720, Accent);
        Text("İLİN POLİTİK DURUMU", 24, 23, 14, Accent);
        Text("X", 318, 22, 21, Muted, 24);
        Text(_city.Name, 24, 53, 32, Color.White, 278);
        Box(24, 103, 312, 1, new Color(61, 76, 88));
        Text("TOPLAM NÜFUS", 24, 121, 13, Muted);
        Text(_statistics.Population.ToString("N0", Turkish), 24, 143, 29, Color.White);
        Text("Nüfusa göre ağırlıklı ortalamalar", 24, 187, 13, Muted);
        Metric("Zenginlik", _statistics.Wealth, 215);
        Metric("Mutluluk", _statistics.Happiness, 260);
        Metric("Eğitim", _statistics.Education, 305);
        Metric("Partizanlık", _statistics.Partisanship, 350);
        Text("İDEOLOJİK DAĞILIM", 24, 402, 15, Accent);

        if (_pie is not null)
            batch.Draw(_pie, origin + new Vector2(24, 439) * scale, null, Color.White,
                0f, Vector2.Zero, 144f / _pie.Width * scale, SpriteEffects.None, 0f);
        Text("Nüfus payı", 190, 466, 14, Muted, 142);
        Text(_statistics.Ideologies.Count + " ideoloji", 190, 492, 21, Color.White, 142);
        Text("%100", 190, 523, 17, Accent, 142);

        var rowHeight = Math.Min(22f, 96f / Math.Max(1, _statistics.Ideologies.Count));
        for (var i = 0; i < _statistics.Ideologies.Count; i++)
        {
            var share = _statistics.Ideologies[i];
            var y = 600 + i * rowHeight;
            var style = Style(share.Ideology);
            Box(24, y + 4, 9, 9, style.Color);
            Text(style.Label, 43, y, Math.Min(15, rowHeight), Color.White, 205);
            Right("%" + (share.Share * 100).ToString("N1", Turkish), 336, y,
                Math.Min(15, rowHeight), Muted);
        }
        Text("Kapat: X / Esc", 24, 699, 12, Muted);
    }

    private void RebuildPie(CityStatistics statistics)
    {
        _pie?.Dispose();
        const int size = 192;
        var pixels = new Color[size * size];
        for (var y = 0; y < size; y++)
        for (var x = 0; x < size; x++)
        {
            // Supersample the circle edge and slice boundaries for a clean chart.
            var sum = Vector4.Zero;
            for (var sy = 0; sy < 2; sy++)
            for (var sx = 0; sx < 2; sx++)
            {
                var dx = x + (sx + 0.5f) / 2 - size / 2f;
                var dy = y + (sy + 0.5f) / 2 - size / 2f;
                if (dx * dx + dy * dy > size * size / 4f)
                    continue;
                var angle = (Math.Atan2(dy, dx) + Math.PI / 2 + Math.Tau) % Math.Tau / Math.Tau;
                double end = 0;
                for (var i = 0; i < statistics.Ideologies.Count; i++)
                {
                    end += statistics.Ideologies[i].Share;
                    if (angle < end || i == statistics.Ideologies.Count - 1)
                    {
                        sum += Style(statistics.Ideologies[i].Ideology).Color.ToVector4();
                        break;
                    }
                }
            }
            pixels[y * size + x] = new Color(sum / 4);
        }
        _pie = new Texture2D(_device, size, size);
        _pie.SetData(pixels);
    }

    private static (string Label, Color Color) Style(string ideology) => ideology switch
    {
        "Conservationism" => ("Muhafazakârlık", new Color(243, 164, 73)),
        "Republicanism" => ("Cumhuriyetçilik", new Color(235, 101, 112)),
        "Nationalism" => ("Milliyetçilik", new Color(99, 165, 235)),
        "Socialism" => ("Sosyalizm", new Color(176, 128, 224)),
        "Religionism" => ("Dincilik", new Color(108, 195, 143)),
        "Centrism" => ("Merkezcilik", new Color(222, 207, 121)),
        "Anarchy" => ("Anarşizm", new Color(159, 169, 184)),
        "Authoritarianism" => ("Otoriterlik", new Color(180, 92, 71)),
        "Liberalism" => ("Liberalizm", new Color(80, 205, 206)),
        "Globalism" => ("Küreselcilik", new Color(110, 128, 216)),
        "Monarchism" => ("Monarşizm", new Color(214, 131, 188)),
        "Militarism" => ("Militarizm", new Color(139, 160, 96)),
        _ => (ideology, new Color(172, 183, 192))
    };

    public void Dispose()
    {
        _pie?.Dispose();
        _pixel.Dispose();
    }
}
