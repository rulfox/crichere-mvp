import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/my-leagues" }));

import { ShellNav } from "./ShellNav";

describe("ShellNav", () => {
  it("renders sidebar, rail and bottom bar with the current tab marked", () => {
    render(<ShellNav />);
    const navs = screen.getAllByRole("navigation", { name: "Main" });
    expect(navs.map((n) => n.className)).toEqual(["sidebar", "rail mrail", "navbar mnav"]);
    const current = screen.getAllByRole("link", { current: "page" });
    expect(current).toHaveLength(3);
    for (const link of current) expect(link).toHaveTextContent("My Leagues");
    expect(screen.getAllByRole("link", { name: "Dashboard" })[0]).toHaveAttribute("href", "/leagues");
  });
});
