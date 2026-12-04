import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { PrimaryNavigation } from "./primary-navigation";

it("offers guest learning in place of unconfigured rankings and restores the clicked trigger focus", () => {
  const open = vi.fn();
  render(
    <PrimaryNavigation
      activeMode="explore"
      onModeChange={vi.fn()}
      onOpenLearning={open}
    />,
  );
  expect(screen.queryByRole("button", { name: "Rankings" })).toBeNull();
  const learning = screen.getByRole("button", { name: "Your learning" });
  fireEvent.click(learning);
  expect(open).toHaveBeenCalledOnce();
  expect(learning).toHaveFocus();
});

it("keeps confirmed rankings and a directly opened rankings screen reachable", () => {
  const view = render(
    <PrimaryNavigation
      activeMode="explore"
      rankingsAvailable
      onModeChange={vi.fn()}
    />,
  );
  expect(screen.getByRole("button", { name: "Rankings" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Your learning" })).toBeVisible();
  view.rerender(
    <PrimaryNavigation activeMode="rankings" onModeChange={vi.fn()} />,
  );
  expect(screen.getByRole("button", { name: "Rankings" })).toHaveAttribute(
    "aria-current",
    "page",
  );
});
