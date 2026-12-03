import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { CountryFacts } from "./country-facts";
import { COUNTRY_CATALOG } from "@/lib/countries/country-catalog";
it("lets learners inspect an individual indicator without claiming the snapshot date is its source year", () => {
  render(
    <CountryFacts
      country={COUNTRY_CATALOG.find((country) => country.id === "USA")!}
      expanded={false}
    />,
  );
  const disclosure = screen.getByLabelText("GDP per capita source and year");
  fireEvent.click(disclosure);
  const details = disclosure.closest("details")!;
  expect(details).toHaveAttribute("open");
  expect(details).toHaveTextContent("Reference yearUnknown");
  expect(details).toHaveTextContent("Original source not recorded");
  expect(details).toHaveTextContent("Unverified");
});
