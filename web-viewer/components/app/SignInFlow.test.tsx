import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authApi = vi.hoisted(() => ({ sendOtp: vi.fn(), resendOtp: vi.fn(), verifyOtp: vi.fn(), signOut: vi.fn() }));
const hardNavigate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/client/web-api", async (orig) => ({ ...(await orig<object>()), authApi }));
vi.mock("@/lib/client/navigate", () => ({ hardNavigate }));

import { messageFor, SignInFlow } from "./SignInFlow";

const CHALLENGE = { challengeId: "c-1", expiresAt: "", resendAvailableAt: new Date(Date.now() + 60_000).toISOString() };

function typePhone(value: string) {
  fireEvent.change(screen.getByPlaceholderText("10-digit mobile number"), { target: { value } });
}
const tickTerms = () => fireEvent.click(screen.getByRole("checkbox"));
const sendButton = () => screen.getByRole("button", { name: /send code/i });

async function toCodeStep() {
  authApi.sendOtp.mockResolvedValue({ ok: true, data: CHALLENGE });
  render(<SignInFlow next={null} />);
  typePhone("9876543210");
  tickTerms();
  await act(async () => fireEvent.click(sendButton()));
  return screen.getByLabelText("6-digit code");
}

describe("SignInFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    try {
      sessionStorage.clear();
    } catch {
      // jsdom always has it
    }
  });

  it("Send code waits for the terms box, as in the app", () => {
    render(<SignInFlow next={null} />);
    typePhone("98765 43210");
    expect(screen.getByPlaceholderText("10-digit mobile number")).toHaveValue("98765 43210");
    expect(sendButton()).toBeDisabled();
    tickTerms();
    expect(sendButton()).toBeEnabled();
  });

  it("checks the number before sending", async () => {
    render(<SignInFlow next={null} />);
    typePhone("98765 4321");
    tickTerms();
    await act(async () => fireEvent.click(sendButton()));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid 10-digit mobile number.");
    expect(authApi.sendOtp).not.toHaveBeenCalled();
  });

  it("sends +91 and shows Verify with the number and a resend countdown", async () => {
    await toCodeStep();
    expect(authApi.sendOtp).toHaveBeenCalledWith("+919876543210", null);
    expect(screen.getByRole("heading", { name: "Enter verification code" })).toBeInTheDocument();
    expect(screen.getByText("98765 43210")).toBeInTheDocument();
    expect(screen.getByText(/Resend in/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verify" })).toBeDisabled();
  });

  it("wrong code shows attempts left", async () => {
    const input = await toCodeStep();
    authApi.verifyOtp.mockResolvedValue({ ok: false, error: { status: 400, code: "INVALID_OTP", attemptsRemaining: 2 } });
    fireEvent.change(input, { target: { value: "482139" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Verify" })));
    expect(screen.getByRole("alert")).toHaveTextContent("Incorrect code. 2 attempts remaining.");
  });

  it("the last wrong code goes back to Sign in with the lockout notice", async () => {
    const input = await toCodeStep();
    authApi.verifyOtp.mockResolvedValue({ ok: false, error: { status: 400, code: "INVALID_OTP", attemptsRemaining: 0 } });
    fireEvent.change(input, { target: { value: "482139" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Verify" })));
    expect(screen.getByText("Too many incorrect attempts")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
  });

  it("a correct code goes to next, or to profile setup when the profile is incomplete", async () => {
    const input = await toCodeStep();
    authApi.verifyOtp.mockResolvedValue({ ok: true, data: { profileComplete: false, accountRestored: false } });
    fireEvent.change(input, { target: { value: "123456" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Verify" })));
    expect(hardNavigate).toHaveBeenCalledWith("/profile/setup");
    expect(authApi.verifyOtp).toHaveBeenCalledWith("c-1", "123456", true);
  });

  it("suspended goes to the Suspended screen with the masked number", async () => {
    const input = await toCodeStep();
    authApi.verifyOtp.mockResolvedValue({ ok: false, error: { status: 403, code: "ACCOUNT_SUSPENDED" } });
    fireEvent.change(input, { target: { value: "123456" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Verify" })));
    expect(hardNavigate).toHaveBeenCalledWith("/suspended");
    expect(sessionStorage.getItem("crichere.suspendedPhone")).toBe("+91 ••••• ••210");
  });

  it("maps backend answers to the app's messages", () => {
    expect(messageFor({ status: 429, code: "RATE_LIMIT_EXCEEDED", retryAfterSeconds: 30 })).toBe(
      "Too many attempts. Please try again in 30 seconds.",
    );
    expect(messageFor({ status: 0, code: "NETWORK" })).toBe("Couldn't reach the server. Check your connection and try again.");
    expect(messageFor({ status: 503, code: "OTP_UNAVAILABLE" })).toBe("We couldn't send a code right now. Please try again later.");
  });
});
