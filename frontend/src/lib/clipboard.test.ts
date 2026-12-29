import { afterEach, describe, expect, it, vi } from "vitest";
import { copyToClipboard } from "./clipboard";

const originalExecCommand = Object.getOwnPropertyDescriptor(document, "execCommand");

afterEach(() => {
  vi.restoreAllMocks();
  if (originalExecCommand !== undefined) {
    Object.defineProperty(document, "execCommand", originalExecCommand);
  } else {
    Reflect.deleteProperty(document, "execCommand");
  }
});

describe("copyToClipboard", () => {
  it("uses navigator.clipboard.writeText when available", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });

    await expect(copyToClipboard("gin-1")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("gin-1");
  });

  it("falls back to execCommand('copy') when navigator.clipboard is unavailable (insecure HTTP context)", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    let selectedText = "";
    const execCommand = vi.fn((command: string) => {
      if (command === "copy" && document.activeElement instanceof HTMLTextAreaElement) {
        selectedText = document.activeElement.value;
        return true;
      }
      return false;
    });
    Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true });

    const button = document.createElement("button");
    document.body.appendChild(button);
    button.focus();

    await expect(copyToClipboard("gin-console-abc.1")).resolves.toBe(true);
    expect(execCommand).toHaveBeenCalledWith("copy");
    expect(selectedText).toBe("gin-console-abc.1");
    expect(document.querySelector("textarea")).toBeNull();
    expect(document.activeElement).toBe(button);
    button.remove();
  });

  it("falls back to execCommand('copy') when navigator.clipboard.writeText rejects", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("NotAllowedError"));
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const execCommand = vi.fn().mockReturnValue(true);
    Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true });

    await expect(copyToClipboard("gin-2")).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith("gin-2");
    expect(execCommand).toHaveBeenCalledWith("copy");
  });

  it("returns false when both Clipboard API and execCommand fail or are unavailable", async () => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    Object.defineProperty(document, "execCommand", { value: undefined, configurable: true });

    await expect(copyToClipboard("gin-3")).resolves.toBe(false);
  });
});
