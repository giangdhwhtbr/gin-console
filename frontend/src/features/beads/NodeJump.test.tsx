import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NodeJump } from "./NodeJump";

afterEach(cleanup);

const nodes = [
  { id: "ex-1", title: "Build auth API", lane: "be", rect: { x: 0, y: 0, width: 184, height: 64 } },
  { id: "ex-2", title: "Login form", lane: "fe", rect: { x: 200, y: 0, width: 184, height: 64 } },
];

describe("NodeJump", () => {
  it("filters nodes by id, title, or lane and invokes onPick on click or Enter", async () => {
    const onPick = vi.fn();
    const onOpenChange = vi.fn();
    render(<NodeJump nodes={nodes} open onOpenChange={onOpenChange} onPick={onPick} />);
    const input = screen.getByRole("combobox", { name: "Jump to node" });
    await userEvent.type(input, "login");
    expect(screen.getByText("Login form")).toBeInTheDocument();
    expect(screen.queryByText("Build auth API")).toBeNull();
    await userEvent.keyboard("{Enter}");
    expect(onPick).toHaveBeenCalledWith("ex-2");
  });

  it("filters by lane and supports ArrowDown/ArrowUp selection and Escape close", async () => {
    const onPick = vi.fn();
    const onOpenChange = vi.fn();
    render(<NodeJump nodes={nodes} open onOpenChange={onOpenChange} onPick={onPick} />);
    const input = screen.getByRole("combobox", { name: "Jump to node" });

    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(onPick).toHaveBeenCalledWith("ex-2");

    onPick.mockClear();
    await userEvent.type(input, "be");
    expect(screen.getByText("Build auth API")).toBeInTheDocument();
    expect(screen.queryByText("Login form")).toBeNull();

    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("opens from the trigger button when closed and picks on click", async () => {
    const onPick = vi.fn();
    const onOpenChange = vi.fn();
    const { rerender } = render(<NodeJump nodes={nodes} open={false} onOpenChange={onOpenChange} onPick={onPick} />);

    await userEvent.click(screen.getByRole("button", { name: "Jump to node" }));
    expect(onOpenChange).toHaveBeenCalledWith(true);

    rerender(<NodeJump nodes={nodes} open onOpenChange={onOpenChange} onPick={onPick} />);
    await userEvent.click(screen.getByRole("button", { name: /Build auth API/ }));
    expect(onPick).toHaveBeenCalledWith("ex-1");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
