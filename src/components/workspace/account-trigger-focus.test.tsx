import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PrimaryNavigation } from "./primary-navigation";
it("captures the clicked Account trigger even when pointer activation did not focus it", () => {
  const opened = vi.fn(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Account" }),
    ),
  );
  render(
    <PrimaryNavigation
      activeMode="explore"
      onModeChange={vi.fn()}
      onAccountOpen={opened}
    />,
  );
  expect(document.activeElement).toBe(document.body);
  fireEvent.click(screen.getByRole("button", { name: "Account" }));
  expect(opened).toHaveBeenCalledOnce();
});
