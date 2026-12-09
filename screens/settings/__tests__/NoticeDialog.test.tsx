import React from "react";
import { Text } from "react-native";
import { act, fireEvent } from "@testing-library/react-native";
import { ConfirmDialog } from "../../../src/components/ui/ConfirmDialog";
import { NoticeDialog } from "../SettingsParts";
import { renderSection } from "./helpers";

describe("NoticeDialog", () => {
  it("keeps the last title and message while the dialog closes", async () => {
    const Harness = () => {
      const [notice, setNotice] = React.useState<{ title: string; message: string } | null>({
        title: "Done",
        message: "All cleared",
      });
      return (
        <>
          <Text testID="close" onPress={() => setNotice(null)}>
            x
          </Text>
          <NoticeDialog notice={notice} onClose={() => setNotice(null)} />
        </>
      );
    };
    const view = await renderSection(<Harness />);
    expect(view.getByText("All cleared")).toBeTruthy();

    await act(async () => {
      fireEvent.press(view.getByTestId("close"));
    });
    // Modal is hidden but still mounted while it fades; its text must not blank.
    const dialog = view.UNSAFE_getByType(ConfirmDialog);
    expect(dialog.props.visible).toBe(false);
    expect(dialog.props.title).toBe("Done");
    expect(dialog.props.message).toBe("All cleared");
  });

  it("is not visible before any notice", async () => {
    const view = await renderSection(<NoticeDialog notice={null} onClose={jest.fn()} />);
    expect(view.UNSAFE_getByType(ConfirmDialog).props.visible).toBe(false);
  });
});
