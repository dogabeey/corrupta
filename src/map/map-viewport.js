const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

export class MapViewport {
  constructor() {
    this.zoom = 1;
    this.centerX = 0.5;
    this.centerY = 0.5;
    this.reservedWidth = 0;
  }

  update(width, height, mapWidth, mapHeight, reservedWidth = 0) {
    this.reservedWidth = reservedWidth;
    this.availableWidth = Math.max(1, width - reservedWidth);
    this.height = height;
    const scale = Math.min(
      Math.max(1, this.availableWidth - 48) / mapWidth,
      Math.max(1, height - 48) / mapHeight,
    ) * this.zoom;
    const displayWidth = mapWidth * scale;
    const displayHeight = mapHeight * scale;
    const limitX = Math.min(0.5, this.availableWidth / (2 * displayWidth));
    const limitY = Math.min(0.5, height / (2 * displayHeight));
    this.centerX = clamp(this.centerX, limitX, 1 - limitX);
    this.centerY = clamp(this.centerY, limitY, 1 - limitY);
    this.rectangle = {
      left: this.availableWidth / 2 - this.centerX * displayWidth,
      top: height / 2 - this.centerY * displayHeight,
      width: displayWidth,
      height: displayHeight,
    };
    return { rectangle: this.rectangle, scale };
  }

  panBy(x, y) {
    if (!this.rectangle) return;
    this.centerX -= x / this.rectangle.width;
    this.centerY -= y / this.rectangle.height;
  }

  zoomAt(x, y, factor) {
    if (!this.rectangle || !Number.isFinite(factor) || factor <= 0) return;
    const { left, top, width, height } = this.rectangle;
    const nextZoom = clamp(this.zoom * factor, 1, 8);
    const ratio = nextZoom / this.zoom;
    this.centerX = (x - left) / width - (x - this.availableWidth / 2) / (width * ratio);
    this.centerY = (y - top) / height - (y - this.height / 2) / (height * ratio);
    this.zoom = nextZoom;
  }
}
