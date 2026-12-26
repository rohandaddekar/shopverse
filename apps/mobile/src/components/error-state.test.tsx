import { render, screen, userEvent } from "@testing-library/react-native";

import { ErrorState } from "./error-state";

// React Native Testing Library renders to an in-memory tree (no phone, no
// pixels). Find things the way a user does: by role and visible text.
describe("ErrorState", () => {
  it("shows the message and calls onRetry when Retry is pressed", async () => {
    const onRetry = jest.fn();
    const user = userEvent.setup();
    await render(
      <ErrorState message="Could not reach the server" onRetry={onRetry} />,
    );

    expect(screen.getByText("Could not reach the server")).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Retry" }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
