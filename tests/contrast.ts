/** WCAG contrast helpers shared by tests. */
import { darkTheme, lightTheme } from "../theme/tokens";

export type TokenTheme = typeof lightTheme | typeof darkTheme;

export const THEMES: Array<[string, TokenTheme]> = [
  ["light", lightTheme],
  ["dark", darkTheme],
];

export type Rgba = [number, number, number, number];

export const parse = (color: string): Rgba => {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/i.exec(color);
  if (hex) {
    const alpha = hex[4] ? parseInt(hex[4], 16) / 255 : 1;
    return [parseInt(hex[1], 16), parseInt(hex[2], 16), parseInt(hex[3], 16), alpha];
  }
  const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(
    color,
  );
  if (!rgb) {
    throw new Error(`Unsupported color: ${color}`);
  }
  return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), rgb[4] ? Number(rgb[4]) : 1];
};

/** Alpha-composites `top` over an opaque `bottom`. */
export const over = (top: Rgba, bottom: Rgba): Rgba => [
  top[0] * top[3] + bottom[0] * (1 - top[3]),
  top[1] * top[3] + bottom[1] * (1 - top[3]),
  top[2] * top[3] + bottom[2] * (1 - top[3]),
  1,
];

const luminance = ([r, g, b]: Rgba): number => {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
};

export const ratio = (a: Rgba, b: Rgba): number => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};

/**
 * What a screen with `<ScreenBackground gradient="map" />` draws behind its
 * content: a world map, a scrim that brings it close to `background`, then the
 * gradient tint. Returns the colour at both ends of the gradient.
 */
export const mapScreenColors = ({ colors, overlay, gradients }: TokenTheme): Rgba[] => {
  const scrimmed = over(parse(overlay.scrim), parse(colors.background));
  return gradients.map.map((stop) => {
    const [r, g, b] = parse(stop);
    return over([r, g, b, overlay.gradientOpacity], scrimmed);
  });
};

/** Lowest ratio of `foreground` on `fill`, both laid over each backdrop. */
export const worstRatio = (backdrops: Rgba[], foreground: string, fill?: string): number =>
  Math.min(
    ...backdrops.map((backdrop) => {
      const surface = fill ? over(parse(fill), backdrop) : backdrop;
      return ratio(over(parse(foreground), surface), surface);
    }),
  );
