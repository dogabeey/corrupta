#nullable enable

using System;
using Microsoft.Xna.Framework;
using Microsoft.Xna.Framework.Graphics;
using Microsoft.Xna.Framework.Input;

namespace CorruptaMonoGame;

public class Game1 : Microsoft.Xna.Framework.Game
{
    private GraphicsDeviceManager _graphics = null!;
    private SpriteBatch _spriteBatch = null!;
    private SpriteFont _cityNameFont = null!;
    private ProvinceMap? _provinceMap;
    private MouseState _previousMouseState;
    private KeyboardState _previousKeyboardState;
    private ProvinceInfoPanel? _infoPanel;
    private bool _startFullscreen = true;

    public Game1()
    {
        _graphics = new GraphicsDeviceManager(this);
        _graphics.HardwareModeSwitch = false;
        _graphics.PreferredBackBufferWidth = 1280;
        _graphics.PreferredBackBufferHeight = 800;
        Window.AllowUserResizing = true;
        Content.RootDirectory = "Content";
        IsMouseVisible = true;
    }

    protected override void LoadContent()
    {
        _spriteBatch = new SpriteBatch(GraphicsDevice);
        _infoPanel = new ProvinceInfoPanel(GraphicsDevice);
        _cityNameFont = Content.Load<SpriteFont>("Fonts/city-labels");
        var mapTexture = Content.Load<Texture2D>("Maps/turkey-provinces");
        _provinceMap = ProvinceMap.Create(
            GraphicsDevice, mapTexture, ProvinceMap.LoadDefinitions());
        _previousMouseState = Mouse.GetState();
        _previousKeyboardState = Keyboard.GetState();
    }

    protected override void Update(GameTime gameTime)
    {
        if (_startFullscreen)
        {
            // Enter fullscreen after the native window exists, allowing its resize
            // event to recreate the Vulkan swapchain at the actual surface size.
            SetFullscreen(true);
            _startFullscreen = false;
        }
#if !__IOS__
        var keyboard = Keyboard.GetState();
        if (keyboard.IsKeyDown(Keys.F11) && _previousKeyboardState.IsKeyUp(Keys.F11))
            SetFullscreen(!_graphics.IsFullScreen);
        if (keyboard.IsKeyDown(Keys.Escape) && _previousKeyboardState.IsKeyUp(Keys.Escape))
        {
            if (_infoPanel?.IsOpen == true)
                _infoPanel.Close();
            else
                Exit();
        }
        _previousKeyboardState = keyboard;
        if (GamePad.GetState(PlayerIndex.One).Buttons.Back == ButtonState.Pressed)
            Exit();
#endif

        if (_provinceMap is not null)
        {
            var mouseState = Mouse.GetState();
            if (mouseState.LeftButton == ButtonState.Pressed &&
                _previousMouseState.LeftButton == ButtonState.Released &&
                !_infoPanel!.HandleClick(new Point(mouseState.X, mouseState.Y), GraphicsDevice.Viewport) &&
                _provinceMap.TrySelect(
                    new Point(mouseState.X, mouseState.Y),
                    MapDestination(),
                    out var city) &&
                city is not null)
            {
                Window.Title = $"Corrupta - {city.Name} (#{city.Id}, #{city.ColorHex})";
                _infoPanel.Show(city);
            }

            _previousMouseState = mouseState;
        }

        _infoPanel?.Update(gameTime);

        base.Update(gameTime);
    }

    protected override void Draw(GameTime gameTime)
    {
        GraphicsDevice.Clear(new Color(24, 28, 32));
        if (_provinceMap is not null)
        {
            _spriteBatch.Begin(samplerState: SamplerState.LinearClamp);
            var destination = MapDestination();
            _provinceMap.Draw(_spriteBatch, destination);
            _provinceMap.DrawCityNames(_spriteBatch, _cityNameFont, destination);
            _infoPanel?.Draw(_spriteBatch, _cityNameFont, GraphicsDevice.Viewport);
            _spriteBatch.End();
        }

        base.Draw(gameTime);
    }

    private Rectangle MapDestination()
    {
        var viewport = GraphicsDevice.Viewport;
        viewport.Width = Math.Max(1, viewport.Width - (_infoPanel?.ReservedWidth(viewport) ?? 0));
        return _provinceMap!.GetDestinationRectangle(viewport);
    }

    private void SetFullscreen(bool fullscreen)
    {
        var display = GraphicsAdapter.DefaultAdapter.CurrentDisplayMode;
        _graphics.PreferredBackBufferWidth = fullscreen ? display.Width : Math.Min(1280, display.Width);
        _graphics.PreferredBackBufferHeight = fullscreen ? display.Height : Math.Min(800, display.Height - 80);
        _graphics.IsFullScreen = fullscreen;
        _graphics.ApplyChanges();
    }

    protected override void UnloadContent()
    {
        _provinceMap?.Dispose();
        _infoPanel?.Dispose();
        _spriteBatch.Dispose();
        base.UnloadContent();
    }
}
