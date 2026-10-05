import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { PassportStamp } from "./passport-stamp";

it.each(["landmark", "capital", "border", "climate", "time"] as const)(
  "uses the authored %s drawing at both Passport sizes",
  (mark) => {
    const { container, rerender } = render(<PassportStamp mark={mark} />);
    expect(container.querySelector("svg")).toHaveAttribute(
      "data-stamp-mark",
      mark,
    );
    expect(container.querySelector("svg")).toHaveAttribute("width", "24");
    expect(container.querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    if (mark === "capital")
      expect(container.querySelectorAll("circle")).toHaveLength(6);
    if (mark === "landmark")
      expect(container.querySelectorAll("circle")).toHaveLength(7);
    rerender(<PassportStamp mark={mark} size={64} />);
    expect(container.querySelector("svg")).toHaveAttribute("width", "64");
  },
);
