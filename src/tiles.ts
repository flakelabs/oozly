import { circlePair, type Options } from "./engine/geometry.js";

// Keep neighboring paths together without one giant bounding box. Tile
// membership only chooses the SVG node. It never clips or rounds a pair.
export function circleLayer(
  root: SVGSVGElement | SVGGElement,
  radius: number,
  {
    tileWidth = 800,
    tileHeight = 400,
    ...options
  }: Options & { tileWidth?: number; tileHeight?: number } = {},
) {
  if (![tileWidth, tileHeight].every((x) => Number.isFinite(x) && x > 0))
    throw RangeError("Expected positive finite tile sizes");
  const circles = circlePair(radius, options);
  type Tile = { path: SVGPathElement; commands: string; previous: string };
  const tiles = new Map<string, Tile>();
  let disposed = false;
  return {
    add(x: number, y: number, bx: number, by: number) {
      if (disposed) throw Error("Layer was destroyed");
      const d = circles.path(x, y, bx, by);
      const key = Math.floor(x / tileWidth) + "," + Math.floor(y / tileHeight);
      let tile = tiles.get(key);
      if (!tile) {
        const path = root.ownerDocument.createElementNS(
          "http://www.w3.org/2000/svg",
          "path",
        );
        path.setAttribute("transform", circles.transform);
        root.append(path);
        tile = { path, commands: "", previous: "" };
        tiles.set(key, tile);
      }
      tile.commands += d;
    },
    flush() {
      for (const [key, tile] of tiles) {
        if (!tile.commands) {
          tile.path.remove();
          tiles.delete(key);
          continue;
        }
        if (tile.previous !== tile.commands)
          tile.path.setAttribute("d", tile.commands);
        tile.previous = tile.commands;
        tile.commands = "";
      }
    },
    destroy() {
      disposed = true;
      for (const tile of tiles.values()) tile.path.remove();
      tiles.clear();
    },
  };
}
