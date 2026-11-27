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

    public Game1()
    {
        _graphics = new GraphicsDeviceManager(this);
        Content.RootDirectory = "Content";
        IsMouseVisible = true;
    }

    protected override void Initialize()
    {
        // TODO: Add your initialization logic here

        base.Initialize();
    }

    protected override void LoadContent()
    {
        _spriteBatch = new SpriteBatch(GraphicsDevice);
        _cityNameFont = Content.Load<SpriteFont>("Fonts/city-labels");
        var mapTexture = Content.Load<Texture2D>("Maps/turkey-provinces");
        _provinceMap = ProvinceMap.Create(
            GraphicsDevice, mapTexture, ProvinceMap.LoadDefinitions());
        _previousMouseState = Mouse.GetState();
    }

    protected override void Update(GameTime gameTime)
    {
#if !__IOS__
        // Exit the game if the Back button (GamePad) or Escape key (Keyboard) is pressed.
        // (iOS does not allow programmatically closing an app.)
        if (GamePad.GetState(PlayerIndex.One).Buttons.Back == ButtonState.Pressed || Keyboard.GetState().IsKeyDown(Keys.Escape))
            Exit();
#endif

        if (_provinceMap is not null)
        {
            var mouseState = Mouse.GetState();
            if (mouseState.LeftButton == ButtonState.Pressed &&
                _previousMouseState.LeftButton == ButtonState.Released &&
                _provinceMap.TrySelect(
                    new Point(mouseState.X, mouseState.Y),
                    _provinceMap.GetDestinationRectangle(GraphicsDevice.Viewport),
                    out var city) &&
                city is not null)
            {
                Window.Title = $"Corrupta - {city.Name} (#{city.Id}, #{city.ColorHex})";
            }

            _previousMouseState = mouseState;
        }

        base.Update(gameTime);
    }

    protected override void Draw(GameTime gameTime)
    {
        GraphicsDevice.Clear(new Color(24, 28, 32));
        if (_provinceMap is not null)
        {
            _spriteBatch.Begin(samplerState: SamplerState.LinearClamp);
            var destination = _provinceMap.GetDestinationRectangle(GraphicsDevice.Viewport);
            _provinceMap.Draw(_spriteBatch, destination);
            _provinceMap.DrawCityNames(_spriteBatch, _cityNameFont, destination);
            _spriteBatch.End();
        }

        base.Draw(gameTime);
    }

    protected override void UnloadContent()
    {
        _provinceMap?.Dispose();
        _spriteBatch.Dispose();
        base.UnloadContent();
    }
}
