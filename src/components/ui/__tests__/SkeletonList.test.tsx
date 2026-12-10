import React from "react";
import i18n from "../../../../i18n";
import { MODES, renderWithTheme } from "./renderWithTheme";
import { SkeletonList } from "../SkeletonList";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe.each(MODES)("SkeletonList (%s)", (mode) => {
  it("is one accessible live region and hides every row from screen readers", async () => {
    const { findByTestId, getAllByTestId } = await renderWithTheme(
      <SkeletonList rowHeight={40} />,
      mode,
    );
    const wrapper = await findByTestId("skeleton-list");
    expect(wrapper.props.accessible).toBe(true);
    expect(wrapper.props.accessibilityLiveRegion).toBe("polite");
    expect(wrapper.props.accessibilityLabel).toBe("Loading...");
    const rows = getAllByTestId("skeleton", { includeHiddenElements: true });
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(row.props.accessibilityElementsHidden).toBe(true);
      expect(row.props.importantForAccessibility).toBe("no-hide-descendants");
    }
  });

  it("does not expose rows as accessible nodes (only the wrapper is announced)", async () => {
    const { findByTestId, queryAllByTestId } = await renderWithTheme(
      <SkeletonList rows={3} rowHeight={40} />,
      mode,
    );
    await findByTestId("skeleton-list");
    expect(queryAllByTestId("skeleton")).toHaveLength(0);
  });

  it("renders no rows for rows={0} and passes rowHeight to the rows", async () => {
    const empty = await renderWithTheme(<SkeletonList rows={0} rowHeight={40} />, mode);
    await empty.findByTestId("skeleton-list");
    expect(empty.queryAllByTestId("skeleton", { includeHiddenElements: true })).toHaveLength(0);
    empty.unmount();
    const full = await renderWithTheme(<SkeletonList rows={1} rowHeight={77} />, mode);
    const [row] = full.getAllByTestId("skeleton", { includeHiddenElements: true });
    expect(JSON.stringify(row.props.style)).toContain("77");
  });
});
