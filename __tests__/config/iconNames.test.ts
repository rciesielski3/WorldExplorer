/**
 * Guards against icon names that do not exist in their glyph map. Such a name
 * does not fail the build or the type check: the icon component silently
 * renders a literal "?" (`glyphMap[name] || '?'`).
 *
 * Metro aliases `react-native-vector-icons/*` to `@expo/vector-icons`, so the
 * glyph map validated here is the Expo one, which is what ships.
 *
 * Names are collected statically. A name is seen when it is written as:
 *   - `name` on an imported icon component
 *   - an `icon` / `iconOn` / `iconOff` prop, object property or default value
 *   - a value of a `somethingIcons` map
 *   - a return value of a `get...Icon` function
 *   - an argument for an `icon` parameter of a function in the same file
 */
import fs from "fs";
import path from "path";
import ts from "typescript";
import materialCommunityGlyphs from "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json";

const root = path.resolve(__dirname, "../..");

// Only family used by the app. Add the glyph map here before using another one.
const GLYPH_MAPS: Record<string, Record<string, number | string>> = {
  MaterialCommunityIcons: materialCommunityGlyphs,
};

const SKIPPED_DIRS = new Set([
  "node_modules",
  "__tests__",
  "android",
  "docs",
  "scripts",
  "jest.mocks",
  "coverage",
  "dist",
]);

// `icon` is not a glyph name here: an emoji rendered as text, and a color token.
const SKIPPED_FILES = new Set(["utils/achievements.ts", "theme/tokens.ts"]);

const ICON_KEY = /^(icon|iconOn|iconOff)$/;
const ICON_IMPORT = /^(?:react-native-vector-icons|@expo\/vector-icons)(?:\/(\w+))?$/;

interface IconUsage {
  name: string;
  location: string;
}

const listSources = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".")) return [];
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return SKIPPED_DIRS.has(entry.name) ? [] : listSources(full);
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec|d)\.tsx?$/.test(entry.name) ? [full] : [];
  });

const literalsIn = (node: ts.Node | undefined): ts.StringLiteralLike[] => {
  if (!node) return [];
  if (ts.isStringLiteralLike(node)) return [node];
  if (ts.isJsxExpression(node) || ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) {
    return literalsIn(node.expression);
  }
  if (ts.isConditionalExpression(node)) {
    return [...literalsIn(node.whenTrue), ...literalsIn(node.whenFalse)];
  }
  if (ts.isBinaryExpression(node)) {
    const operator = node.operatorToken.kind;
    if (
      operator === ts.SyntaxKind.BarBarToken ||
      operator === ts.SyntaxKind.QuestionQuestionToken
    ) {
      return [...literalsIn(node.left), ...literalsIn(node.right)];
    }
    if (operator === ts.SyntaxKind.AmpersandAmpersandToken) return literalsIn(node.right);
  }
  return [];
};

const extractIconUsages = (fileName: string, code: string) => {
  const source = ts.createSourceFile(
    fileName,
    code,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const usages: IconUsage[] = [];
  const families: string[] = [];
  const components = new Set<string>();
  const iconParameterIndex = new Map<string, number>();

  const add = (node: ts.Node | undefined): void => {
    for (const literal of literalsIn(node)) {
      const { line } = source.getLineAndCharacterOfPosition(literal.getStart());
      usages.push({ name: literal.text, location: `${fileName}:${line + 1}` });
    }
  };

  const addReturns = (node: ts.Node): void => {
    if (ts.isReturnStatement(node)) add(node.expression);
    ts.forEachChild(node, addReturns);
  };

  // First pass: icon imports and local helpers that take an `icon` argument.
  const collectDeclarations = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const match = node.moduleSpecifier.text.match(ICON_IMPORT);
      if (match) {
        const clause = node.importClause;
        if (match[1] && clause?.name) {
          families.push(match[1]);
          components.add(clause.name.text);
        } else if (clause?.namedBindings && ts.isNamedImports(clause.namedBindings)) {
          for (const element of clause.namedBindings.elements) {
            families.push((element.propertyName ?? element.name).text);
            components.add(element.name.text);
          }
        }
      }
    }
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      ts.isArrowFunction(node.initializer)
    ) {
      const index = node.initializer.parameters.findIndex((p) =>
        ICON_KEY.test(p.name.getText(source)),
      );
      if (index >= 0) iconParameterIndex.set(node.name.text, index);
    }
    ts.forEachChild(node, collectDeclarations);
  };

  const collectNames = (node: ts.Node): void => {
    if (ts.isJsxAttribute(node)) {
      const attribute = node.name.getText(source);
      const tag = node.parent.parent.tagName.getText(source);
      if (ICON_KEY.test(attribute) || (attribute === "name" && components.has(tag))) {
        add(node.initializer);
      }
    } else if (ts.isPropertyAssignment(node) && ICON_KEY.test(node.name.getText(source))) {
      add(node.initializer);
    } else if (
      (ts.isBindingElement(node) || ts.isParameter(node)) &&
      ICON_KEY.test(node.name.getText(source))
    ) {
      add(node.initializer);
    } else if (
      ts.isVariableDeclaration(node) &&
      /Icons$/.test(node.name.getText(source)) &&
      node.initializer &&
      ts.isObjectLiteralExpression(node.initializer)
    ) {
      for (const property of node.initializer.properties) {
        if (ts.isPropertyAssignment(property)) add(property.initializer);
      }
    } else if (ts.isFunctionDeclaration(node) && /^get\w*Icon$/.test(node.name?.text ?? "")) {
      addReturns(node);
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const index = iconParameterIndex.get(node.expression.text);
      if (index !== undefined) add(node.arguments[index]);
    }
    ts.forEachChild(node, collectNames);
  };

  collectDeclarations(source);
  collectNames(source);

  return { usages, families };
};

const findInvalid = (usages: IconUsage[]): string[] =>
  usages
    .filter(({ name }) => !(name in GLYPH_MAPS.MaterialCommunityIcons))
    .map(({ name, location }) => `${location} "${name}"`);

describe("icon names", () => {
  const results = listSources(root)
    .map((file) => path.relative(root, file))
    .filter((file) => !SKIPPED_FILES.has(file))
    .map((file) => extractIconUsages(file, fs.readFileSync(path.join(root, file), "utf8")));
  const usages = results.flatMap((result) => result.usages);

  it("only imports icon families whose glyph map is validated here", () => {
    const families = [...new Set(results.flatMap((result) => result.families))];

    expect(families).toEqual(Object.keys(GLYPH_MAPS));
  });

  it("uses only names that exist in the glyph map", () => {
    expect(findInvalid(usages)).toEqual([]);
  });

  it("actually collects names from the app sources", () => {
    const names = usages.map((usage) => usage.name);

    expect(new Set(names).size).toBeGreaterThan(50);
    // One per indirect form: icons map, returned value, helper argument,
    // default value, object property and toggle prop.
    expect(names).toEqual(
      expect.arrayContaining([
        "flag-outline",
        "wifi-off",
        "translate",
        "inbox-outline",
        "lightbulb-outline",
        "bell-off",
      ]),
    );
  });

  it("flags unknown names in every supported form", () => {
    const fixture = `
      import MaterialCommunityIcons from "react-native-vector-icons/MaterialCommunityIcons";
      const typeIcons = { a: "bad-map" };
      function getErrorIcon() { return "bad-return"; }
      const renderCard = (title: string, icon?: string) => null;
      const items = [{ icon: "bad-property" }];
      const Toggle = ({ iconOn = "bad-default" }) => (
        <>
          <MaterialCommunityIcons name={iconOn ? "bad-ternary" : "earth"} />
          <Badge icon="bad-prop" />
          {renderCard("t", "bad-argument")}
        </>
      );
    `;

    expect(findInvalid(extractIconUsages("fixture.tsx", fixture).usages).sort()).toEqual(
      [
        'fixture.tsx:3 "bad-map"',
        'fixture.tsx:4 "bad-return"',
        'fixture.tsx:6 "bad-property"',
        'fixture.tsx:7 "bad-default"',
        'fixture.tsx:9 "bad-ternary"',
        'fixture.tsx:10 "bad-prop"',
        'fixture.tsx:11 "bad-argument"',
      ].sort(),
    );
  });
});
