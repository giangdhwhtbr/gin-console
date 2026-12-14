import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ExportBugsMenu } from "./ExportBugsMenu";

afterEach(cleanup);

const links = async () => (await screen.findAllByRole("menuitem")).map((a) => [a.textContent, a.getAttribute("href"), a.hasAttribute("download")]);

describe("ExportBugsMenu", () => {
  it("opens on click with Excel and CSV download links for a milestone scope", async () => {
    render(<ExportBugsMenu project="alpha" milestone="m2" days={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Export bugs" }));
    expect(await links()).toEqual([
      ["Excel (.xlsx)", "/api/reports/bugs/export?project=alpha&format=xlsx&milestone=m2", true],
      ["CSV (.csv)", "/api/reports/bugs/export?project=alpha&format=csv&milestone=m2", true],
    ]);
  });

  it("uses days when scoped by period", async () => {
    render(<ExportBugsMenu project="alpha" milestone={null} days={30} />);
    await userEvent.click(screen.getByRole("button", { name: "Export bugs" }));
    expect(await links()).toEqual([
      ["Excel (.xlsx)", "/api/reports/bugs/export?project=alpha&format=xlsx&days=30", true],
      ["CSV (.csv)", "/api/reports/bugs/export?project=alpha&format=csv&days=30", true],
    ]);
  });

  it("omits scope params when neither milestone nor days is set and encodes project name", async () => {
    render(<ExportBugsMenu project="a b" milestone={null} days={null} />);
    await userEvent.click(screen.getByRole("button", { name: "Export bugs" }));
    expect((await links())[1]).toEqual(["CSV (.csv)", "/api/reports/bugs/export?project=a+b&format=csv", true]);
  });
});
