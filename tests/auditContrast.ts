/** Walks a rendered tree and lists the text and icons below WCAG AA. */
import { StyleSheet } from "react-native";

import { Rgba, over, parse, ratio } from "./contrast";

/** The shape of `render().toJSON()` (react-test-renderer ships no types here). */
interface HostNode {
  type: string;
  props: { style?: object; name?: string; color?: string };
  children: Node[] | null;
}
type Node = HostNode | string;
type Tree = HostNode | HostNode[] | null;

interface TextStyleLike {
  color?: string;
  backgroundColor?: string;
  fontSize?: number;
  fontWeight?: string;
  fontFamily?: string;
}

/** WCAG "large text": 18pt, or 14pt bold. */
const isLarge = ({ fontSize = 14, fontWeight, fontFamily }: TextStyleLike) => {
  const bold = fontWeight === "bold" || Number(fontWeight) >= 700 || !!fontFamily?.endsWith("Bold");
  return fontSize >= 24 || (bold && fontSize >= 18.66);
};

export function auditContrast(tree: Tree, backdrops: Rgba[]) {
  const failures: string[] = [];
  let checked = 0;
  let icons = 0;

  const check = (label: string, color: string, surfaces: Rgba[], minimum: number) => {
    const worst = Math.min(...surfaces.map((s) => ratio(over(parse(color), s), s)));
    checked += 1;
    if (worst < minimum) {
      failures.push(`${label}: ${worst.toFixed(2)} < ${minimum} (${color})`);
    }
  };

  const walk = (node: Node, surfaces: Rgba[], inherited: TextStyleLike) => {
    if (typeof node === "string") {
      if (node.trim()) {
        check(
          `text "${node}"`,
          inherited.color ?? "#000000",
          surfaces,
          isLarge(inherited) ? 3 : 4.5,
        );
      }
      return;
    }
    const style = (StyleSheet.flatten(node.props.style) ?? {}) as TextStyleLike;
    const fill = style.backgroundColor;
    const painted =
      fill && fill !== "transparent" ? surfaces.map((s) => over(parse(fill), s)) : surfaces;
    const { name, color } = node.props;

    if (name && color) {
      icons += 1;
      check(`icon "${name}"`, color, painted, 3);
      return;
    }
    // Text style cascades into nested text only.
    const text = node.type === "Text" ? { ...inherited, ...style } : {};
    (node.children ?? []).forEach((child) => walk(child, painted, text));
  };

  ([] as HostNode[]).concat(tree ?? []).forEach((node) => walk(node, backdrops, {}));
  return { failures, checked, icons };
}
