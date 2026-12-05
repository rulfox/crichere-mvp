import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const push = vi.hoisted(() => vi.fn());
const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }), usePathname: () => "/my-leagues" }));

import { SESSION_ENDED_EVENT, SUSPENDED_EVENT } from "@/lib/client/web-api";
import { AppChrome } from "./AppChrome";

describe("AppChrome", () => {
  it("shows the signed-out dialog; Esc closes it and Sign in comes back to this page", () => {
    render(<AppChrome><button>Inside</button></AppChrome>);
    act(() => void window.dispatchEvent(new Event(SESSION_ENDED_EVENT)));
    const dialog = screen.getByRole("dialog", { name: "You've been signed out" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveFocus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();

    act(() => void window.dispatchEvent(new Event(SESSION_ENDED_EVENT)));
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(push).toHaveBeenCalledWith("/sign-in?next=%2Fmy-leagues");
  });

  it("goes to Suspended when the account is suspended mid-session", () => {
    render(<AppChrome><p>x</p></AppChrome>);
    act(() => void window.dispatchEvent(new Event(SUSPENDED_EVENT)));
    expect(replace).toHaveBeenCalledWith("/suspended");
  });

  it("shows the offline bar while offline", () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    render(<AppChrome><p>x</p></AppChrome>);
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();
    online.mockRestore();
  });

  it("has a skip link to the content", () => {
    render(<AppChrome><p>x</p></AppChrome>);
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
  });
});
