import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ExpeditionSources } from "./expedition-sources";

const load = vi.hoisted(() => vi.fn());
vi.mock("@/lib/expeditions/catalog", () => ({
  EXPEDITION_CATALOG: [{ id: "wonders" }, { id: "capitals" }],
  expeditionRepository: { load },
}));
it("keeps available references and retries a failed source pack", async () => {
  const pack = (id: string) => ({
    status: "ready",
    pack: {
      id,
      title: id,
      sources: [
        {
          id: "ref",
          title: `${id} reference`,
          url: "https://example.com/source",
          publisher: "Museum",
          accessedOn: "2026-10-04",
        },
      ],
    },
  });
  load.mockImplementation(async (id) =>
    id === "capitals" ? { status: "unavailable" } : pack(id),
  );
  render(<ExpeditionSources />);
  fireEvent.click(await screen.findByText("wonders", { selector: "summary" }));
  expect(
    screen.getByRole("link", { name: /wonders reference/ }),
  ).toHaveAttribute("href", "https://example.com/source");
  load.mockImplementation(async (id) => pack(id));
  fireEvent.click(screen.getByRole("button", { name: "Retry sources" }));
  expect(
    await screen.findByText("capitals", { selector: "summary" }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Retry sources" }),
  ).not.toBeInTheDocument();
});
