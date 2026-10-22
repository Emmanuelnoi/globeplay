import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { Passport } from "./passport";
const mocks = vi.hoisted(() => ({
  state: {
    status: "ready",
    user: { id: "a" } as { id: string } | null,
    client: {},
  },
}));
vi.mock("./use-account", () => ({ useAccount: () => mocks.state }));
vi.mock("./device-passport", () => ({
  DevicePassport: () => <p>Device-only history</p>,
}));
vi.mock("./account-progress", () => ({
  AccountProgress: ({ ownerId }: { ownerId: string }) => (
    <p>Verified account {ownerId}</p>
  ),
}));
beforeEach(() => {
  mocks.state = { status: "ready", user: { id: "a" }, client: {} };
});
it("defaults to Device and does not combine sources when Account is selected", () => {
  render(<Passport />);
  expect(screen.getByText("Device-only history")).toBeVisible();
  expect(screen.queryByText("Verified account a")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Account" }));
  expect(screen.getByText("Verified account a")).toBeVisible();
  expect(screen.queryByText("Device-only history")).not.toBeInTheDocument();
});
it("can open directly to the verified account source without showing device history", () => {
  render(<Passport initialSource="account" />);
  expect(screen.getByText("Verified account a")).toBeVisible();
  expect(screen.queryByText("Device-only history")).not.toBeInTheDocument();
});
it("immediately hides account Passport during account verification and switches owners", () => {
  const view = render(<Passport />);
  fireEvent.click(screen.getByRole("button", { name: "Account" }));
  mocks.state.status = "loading";
  mocks.state.user = null;
  view.rerender(<Passport />);
  expect(screen.queryByText("Verified account a")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Account" })).toBeDisabled();
  mocks.state.status = "ready";
  mocks.state.user = { id: "b" };
  view.rerender(<Passport />);
  expect(screen.getByText("Verified account b")).toBeVisible();
});
