import React from "react";
import { Modal, StyleSheet } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import { ConfirmDialog } from "../ConfirmDialog";
import { MODES, renderWithTheme, themeFor } from "./renderWithTheme";

// The backdrop is deliberately hidden from the accessibility tree.
const HIDDEN = { includeHiddenElements: true };

describe.each(MODES)("ConfirmDialog (%s)", (mode) => {
  const setup = (props: Partial<React.ComponentProps<typeof ConfirmDialog>> = {}) => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const utils = renderWithTheme(
      <ConfirmDialog
        visible
        title="Reset progress?"
        message="This cannot be undone."
        confirmLabel="Reset"
        cancelLabel="Keep"
        onConfirm={onConfirm}
        onCancel={onCancel}
        {...props}
      />,
      mode,
    );
    return { utils, onConfirm, onCancel };
  };

  it("renders title, message and both buttons", async () => {
    const { utils } = setup();
    const { findByText, findByRole } = await utils;
    expect(await findByText("Reset progress?")).toBeTruthy();
    expect(await findByText("This cannot be undone.")).toBeTruthy();
    expect((await findByRole("header")).props.children).toBe("Reset progress?");
    expect(await findByText("Reset")).toBeTruthy();
    expect(await findByText("Keep")).toBeTruthy();
  });

  it("omits the message when none is given", async () => {
    const { utils } = setup({ message: undefined });
    const { queryByText, findByText } = await utils;
    expect(await findByText("Reset progress?")).toBeTruthy();
    expect(queryByText("This cannot be undone.")).toBeNull();
  });

  it("renders nothing while not visible", async () => {
    const { utils } = setup({ visible: false });
    const { queryByText } = await utils;
    expect(queryByText("Reset progress?")).toBeNull();
  });

  it("confirm calls onConfirm only", async () => {
    const { utils, onConfirm, onCancel } = setup();
    fireEvent.press(await (await utils).findByText("Reset"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("cancel button calls onCancel only", async () => {
    const { utils, onConfirm, onCancel } = setup();
    fireEvent.press(await (await utils).findByText("Keep"));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("backdrop press calls onCancel, not onConfirm", async () => {
    const { utils, onConfirm, onCancel } = setup();
    fireEvent.press(await (await utils).findByTestId("confirm-dialog-backdrop", HIDDEN));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("hardware back (Modal onRequestClose) calls onCancel, not onConfirm", async () => {
    const { utils, onConfirm, onCancel } = setup();
    const { UNSAFE_getByType } = await utils;
    act(() => {
      UNSAFE_getByType(Modal).props.onRequestClose();
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("traps focus: modal view flag set on the panel", async () => {
    const { utils } = setup();
    const { findByTestId } = await utils;
    expect((await findByTestId("confirm-dialog-panel")).props.accessibilityViewIsModal).toBe(true);
  });

  it("destructive confirm uses the danger token; default uses the primary fill", async () => {
    const colors = themeFor(mode).colors;
    const destructive = setup({ destructive: true });
    const d = await destructive.utils;
    const dStyle = StyleSheet.flatten((await d.findByTestId("confirm-dialog-confirm")).props.style);
    expect(dStyle.backgroundColor).toBe(colors.errorFill);
    d.unmount();

    const normal = setup();
    const n = await normal.utils;
    const nStyle = StyleSheet.flatten((await n.findByTestId("confirm-dialog-confirm")).props.style);
    expect(nStyle.backgroundColor).toBe(colors.primaryFill);
  });

  it("buttons are at least 48dp tall and labelled", async () => {
    const { utils } = setup();
    const { findByTestId } = await utils;
    for (const id of ["confirm-dialog-confirm", "confirm-dialog-cancel"]) {
      const btn = await findByTestId(id);
      expect(StyleSheet.flatten(btn.props.style).minHeight).toBeGreaterThanOrEqual(48);
      expect(btn.props.accessibilityRole).toBe("button");
    }
  });

  it("hides the backdrop from screen readers so Cancel is announced once, but keeps it pressable", async () => {
    const { utils, onCancel } = setup();
    const backdrop = await (await utils).findByTestId("confirm-dialog-backdrop", HIDDEN);
    expect(backdrop.props.accessible).toBe(false);
    expect(backdrop.props.accessibilityElementsHidden).toBe(true);
    expect(backdrop.props.importantForAccessibility).toBe("no");
    expect(backdrop.props.accessibilityRole).toBeUndefined();
    fireEvent.press(backdrop);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("fires onConfirm at most once per open and re-arms when reopened", async () => {
    const { utils, onConfirm } = setup();
    const { findByText, rerenderUi } = await utils;
    const confirm = await findByText("Reset");
    fireEvent.press(confirm);
    fireEvent.press(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    const again = (visible: boolean) => (
      <ConfirmDialog
        visible={visible}
        title="Reset progress?"
        confirmLabel="Reset"
        cancelLabel="Keep"
        onConfirm={onConfirm}
        onCancel={jest.fn()}
      />
    );
    rerenderUi(again(false));
    rerenderUi(again(true));
    fireEvent.press(await findByText("Reset"));
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });
});
