import { render, screen, userEvent } from "@testing-library/react-native";

import { Button } from "./button";
import { Text } from "./text";

const button = () => screen.getByRole("button", { name: "Save" });

async function renderButton(loading: boolean) {
  const onPress = jest.fn();
  await render(
    <Button loading={loading} onPress={onPress}>
      <Text>Save</Text>
    </Button>,
  );
  return { user: userEvent.setup(), onPress };
}

describe("Button", () => {
  it("can be pressed when nothing is loading", async () => {
    const { user, onPress } = await renderButton(false);

    await user.press(button());

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(button()).not.toBeBusy();
  });

  it("ignores presses and says it is busy while loading", async () => {
    const { user, onPress } = await renderButton(true);

    await user.press(button());

    expect(onPress).not.toHaveBeenCalled();
    expect(button()).toBeDisabled();
    expect(button()).toBeBusy();
  });
});
