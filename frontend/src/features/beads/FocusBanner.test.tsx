import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FocusBanner } from "./FocusBanner";

afterEach(cleanup);

describe("FocusBanner", () => {
  it("shows focused bead, upstream/downstream counts, quick-hop menus, Fit chain, and Exit focus", async () => {
    const onJump = vi.fn();
    const onFitChain = vi.fn();
    const onExit = vi.fn();
    render(
      <FocusBanner
        beadId="ex-2"
        title="Build UI"
        blockers={[{ id: "ex-1", title: "Auth API", state: "Done" }]}
        dependents={[{ id: "ex-3", title: "QA suite", state: "Blocked" }]}
        onJump={onJump}
        onFitChain={onFitChain}
        onExit={onExit}
      />,
    );
    expect(screen.getByText("ex-2")).toBeInTheDocument();
    expect(screen.getByText("Build UI")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /1 upstream/i }));
    await userEvent.click(screen.getByRole("button", { name: /ex-1/ }));
    expect(onJump).toHaveBeenCalledWith("ex-1");

    await userEvent.click(screen.getByRole("button", { name: /1 downstream/i }));
    await userEvent.click(screen.getByRole("button", { name: /ex-3/ }));
    expect(onJump).toHaveBeenCalledWith("ex-3");

    await userEvent.click(screen.getByRole("button", { name: "Fit chain" }));
    expect(onFitChain).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: "Exit focus" }));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it("disables upstream/downstream buttons when empty and closes popover on Escape", async () => {
    render(
      <FocusBanner
        beadId="ex-2"
        title="Build UI"
        blockers={[]}
        dependents={[{ id: "ex-3", title: "QA suite", state: "Blocked" }]}
        onJump={vi.fn()}
        onFitChain={vi.fn()}
        onExit={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: /0 upstream/i })).toBeDisabled();
    const downBtn = screen.getByRole("button", { name: /1 downstream/i });
    expect(downBtn).toBeEnabled();

    await userEvent.click(downBtn);
    expect(screen.getByRole("button", { name: /ex-3/ })).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("button", { name: /ex-3/ })).toBeNull();
  });

  it("renders Only related / Blur others toggle and Details action when provided", async () => {
    const onToggleIsolate = vi.fn();
    const onOpenDetails = vi.fn();
    const { rerender } = render(
      <FocusBanner
        beadId="ex-2"
        title="Build UI"
        blockers={[]}
        dependents={[]}
        isolated
        onToggleIsolate={onToggleIsolate}
        onOpenDetails={onOpenDetails}
        onJump={vi.fn()}
        onFitChain={vi.fn()}
        onExit={vi.fn()}
      />,
    );
    const isoBtn = screen.getByRole("button", { name: "Only related" });
    expect(isoBtn).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(isoBtn);
    expect(onToggleIsolate).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: "Details" }));
    expect(onOpenDetails).toHaveBeenCalledTimes(1);

    rerender(
      <FocusBanner
        beadId="ex-2"
        title="Build UI"
        blockers={[]}
        dependents={[]}
        isolated={false}
        onToggleIsolate={onToggleIsolate}
        onOpenDetails={onOpenDetails}
        onJump={vi.fn()}
        onFitChain={vi.fn()}
        onExit={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Blur others" })).toHaveAttribute("aria-pressed", "false");
  });
});
