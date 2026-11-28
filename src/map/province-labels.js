export function createTextCanvas(width, height, cities, extents, mapBounds) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("The browser could not create a 2D canvas for province labels.");
  }

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "bold 24px Arial, sans-serif";

  for (const city of cities) {
    if (!city.name?.trim()) {
      continue;
    }

    const bounds = extents.get(city.colorKey);
    const startX = bounds.minX - mapBounds.minX;
    const endX = bounds.maxX - mapBounds.minX;
    const startY = bounds.minXY - mapBounds.minY;
    const endY = bounds.maxXY - mapBounds.minY;
    const cityTop = bounds.minY - mapBounds.minY;
    const cityBottom = bounds.maxY - mapBounds.minY;
    const centerY = (cityTop + cityBottom) / 2;
    const rotation = Math.atan2(endY - startY, endX - startX);
    const measured = context.measureText(city.name);
    const textWidth = measured.width;
    const textHeight = 28;
    const absoluteCosine = Math.abs(Math.cos(rotation));
    const absoluteSine = Math.abs(Math.sin(rotation));
    const rotatedTextWidth =
      absoluteCosine * textWidth + absoluteSine * textHeight;
    const rotatedTextHeight =
      absoluteSine * textWidth + absoluteCosine * textHeight;
    const availableHeight =
      2 * Math.min(centerY - cityTop, cityBottom - centerY);
    const maximumWidth = (endX - startX + 1) * 0.9;
    const maximumHeight = Math.min(
      (cityBottom - cityTop + 1) * 0.8,
      availableHeight * 0.8,
    );
    const textScale = Math.min(
      0.8,
      maximumWidth / rotatedTextWidth,
      maximumHeight / rotatedTextHeight,
    );
    if (textScale < 0.2) {
      continue;
    }

    const centerX = (startX + endX + 1) / 2;
    context.save();
    context.translate(centerX, centerY);
    context.rotate(rotation);
    context.font = `bold ${24 * textScale}px Arial, sans-serif`;
    context.fillStyle = "#000";
    context.fillText(city.name, 1, 1);
    context.fillStyle = "#fff";
    context.fillText(city.name, 0, 0);
    context.restore();
  }
  return canvas;
}
