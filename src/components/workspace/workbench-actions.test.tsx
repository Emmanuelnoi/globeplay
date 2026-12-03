import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkbenchActions } from "./workbench-actions";

afterEach(cleanup);

describe("persistent workbench actions", () => {
  it("keeps native form submission and secondary controls correct outside the scrolling form", () => {
    const submit = vi.fn();
    const exit = vi.fn();
    const { container } = render(
      <section className="compact-workbench">
        <div className="learning-dock-body">
          <form
            id="answer-form"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <label>
              Answer
              <input name="answer" defaultValue="Ghana" />
            </label>
            <WorkbenchActions>
              <button type="submit" form="answer-form">
                Confirm answer
              </button>
              <button type="button" onClick={exit}>
                Save &amp; exit
              </button>
            </WorkbenchActions>
          </form>
        </div>
      </section>,
    );
    const confirm = screen.getByRole("button", { name: "Confirm answer" });
    const form = container.querySelector("form");
    expect((confirm as HTMLButtonElement).form).toBe(form);
    expect(confirm.closest("form")).toBeNull();
    expect(confirm.closest(".workbench-action-host")?.parentElement).toBe(
      container.querySelector("section"),
    );
    fireEvent.click(confirm);
    expect(submit).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Save & exit" }));
    expect(exit).toHaveBeenCalledOnce();
    expect(submit).toHaveBeenCalledOnce();
  });

  it("does not expose a custom journey action while its disclosure is closed", () => {
    const { container } = render(
      <section className="compact-workbench">
        <details>
          <summary>Build your journey</summary>
          <WorkbenchActions>
            <button type="button">Start journey</button>
          </WorkbenchActions>
        </details>
      </section>,
    );
    const details = container.querySelector("details")!;
    const host = container.querySelector(".workbench-action-host")!;
    expect(host).not.toBeVisible();
    details.open = true;
    fireEvent(details, new Event("toggle"));
    expect(host).toBeVisible();
    details.open = false;
    fireEvent(details, new Event("toggle"));
    expect(host).not.toBeVisible();
  });

  it("removes the dock footer when the active task unmounts", () => {
    const { container, rerender } = render(
      <section className="compact-workbench">
        <WorkbenchActions>
          <button>Next stop</button>
        </WorkbenchActions>
      </section>,
    );
    expect(container.querySelectorAll(".workbench-action-host")).toHaveLength(
      1,
    );
    rerender(
      <section className="compact-workbench">
        <p>Route library</p>
      </section>,
    );
    expect(container.querySelector(".workbench-action-host")).toBeNull();
    expect(screen.queryByRole("button", { name: "Next stop" })).toBeNull();
  });
});
