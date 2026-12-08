import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyIdButton } from "./CopyIdButton";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("CopyIdButton", () => {
  it("copies the id to the clipboard, shows copied feedback for 2 s, and stops click propagation", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const parentClick = vi.fn();

    render(
      <div onClick={parentClick}>
        <CopyIdButton id="gin-console-abc.1" />
      </div>,
    );

    const button = screen.getByRole("button", { name: "Copy id gin-console-abc.1" });
    await act(async () => {
      fireEvent.click(button);
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith("gin-console-abc.1");
    expect(parentClick).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Copied gin-console-abc.1" })).toHaveAttribute("title", "Copied");

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByRole("button", { name: "Copy id gin-console-abc.1" })).toHaveAttribute("title", "Copy id");
  });
});
