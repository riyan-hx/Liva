import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ICON_NAMES, Icon } from "@/components/icons";

describe("Icon", () => {
  it("ships all 33 icons from Figma", () => {
    expect(ICON_NAMES).toHaveLength(33);
  });

  it("renders every icon with currentColor and the given size", () => {
    for (const name of ICON_NAMES) {
      const { container, unmount } = render(<Icon name={name} size={18} />);
      const svg = container.querySelector("svg")!;
      expect(svg).toHaveAttribute("width", "18");
      expect(svg.querySelectorAll("path").length).toBeGreaterThan(0);
      expect(svg.innerHTML).toContain("currentColor");
      unmount();
    }
  });

  it("is decorative unless labelled", () => {
    const { container, rerender } = render(<Icon name="check" />);
    expect(container.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    rerender(<Icon name="check" label="Done" />);
    expect(container.querySelector("svg")).toHaveAttribute("role", "img");
  });
});
