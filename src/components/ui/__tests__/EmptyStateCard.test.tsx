import React from "react";
import { StyleSheet } from "react-native";
import { fireEvent, waitFor } from "@testing-library/react-native";
import EmptyStateCard from "../EmptyStateCard";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";

describe.each(MODES)("EmptyStateCard (%s)", (mode) => {
  it("renders icon, title and subtitle without a CTA by default", async () => {
    const { findByText, findByTestId, queryByRole } = await renderWithTheme(
      <EmptyStateCard icon="compass-outline" title="No visited countries" subtitle="Mark one." />,
      mode,
    );
    expect(await findByText("No visited countries")).toBeTruthy();
    expect(await findByText("Mark one.")).toBeTruthy();
    expect(await findByTestId("empty-state-card")).toBeTruthy();
    expect(queryByRole("button")).toBeNull();
  });

  it("renders the CTA and calls onAction once when pressed", async () => {
    const onAction = jest.fn();
    const { findByRole } = await renderWithTheme(
      <EmptyStateCard title="Nothing" actionLabel="Explore" onAction={onAction} />,
      mode,
    );
    const cta = await findByRole("button");
    expect(cta.props.accessibilityLabel).toBe("Explore");
    fireEvent.press(cta);
    await waitFor(() => expect(onAction).toHaveBeenCalledTimes(1));
  });

  it("hides the CTA when showAction is false or onAction is missing", async () => {
    const { queryByRole, rerenderUi } = await renderWithTheme(
      <EmptyStateCard title="Nothing" actionLabel="Explore" onAction={jest.fn()} showAction={false} />,
      mode,
    );
    await waitFor(() => expect(queryByRole("button")).toBeNull());
    rerenderUi(<EmptyStateCard title="Nothing" actionLabel="Explore" />);
    expect(queryByRole("button")).toBeNull();
  });

  it("keeps the title reachable as a header for screen readers", async () => {
    const { findByRole } = await renderWithTheme(<EmptyStateCard title="Nothing" />, mode);
    expect((await findByRole("header")).props.children).toBe("Nothing");
  });

  it("renders an icon inside the CTA only when actionIcon is given", async () => {
    const { findByRole, rerenderUi } = await renderWithTheme(
      <EmptyStateCard title="Nothing" actionLabel="Retry" onAction={jest.fn()} />,
      mode,
    );
    const withoutIcon = await findByRole("button");
    expect(withoutIcon.findAll((n: { props: { name?: string } }) => n.props.name === "reload")).toHaveLength(0);
    rerenderUi(
      <EmptyStateCard title="Nothing" actionLabel="Retry" actionIcon="reload" onAction={jest.fn()} />,
    );
    const withIcon = await findByRole("button");
    expect(withIcon.findAll((n: { props: { name?: string } }) => n.props.name === "reload").length).toBeGreaterThan(0);
  });

  it("labels the CTA with the caller's text, not a hardcoded string", async () => {
    const { findByRole } = await renderWithTheme(
      <EmptyStateCard title="Nic" actionLabel="Spróbuj ponownie" onAction={jest.fn()} />,
      mode,
    );
    expect((await findByRole("button")).props.accessibilityLabel).toBe("Spróbuj ponownie");
  });

  it("sits on the glass surface token", async () => {
    const { findByTestId } = await renderWithTheme(<EmptyStateCard title="Nothing" />, mode);
    const style = StyleSheet.flatten((await findByTestId("empty-state-card")).props.style);
    expect(style.backgroundColor).toBe(themeFor(mode).colors.surfaceGlass);
  });
});
