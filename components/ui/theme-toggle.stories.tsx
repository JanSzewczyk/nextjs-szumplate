import { expect, screen, waitFor } from "storybook/test";
import preview from "~/.storybook/preview";
import { ThemeToggle } from "./theme-toggle";

const meta = preview.meta({
  beforeEach: () => {
    // next-themes keeps the chosen theme here; a value left by an earlier test would satisfy the next one.
    localStorage.removeItem("theme");
  },
  component: ThemeToggle,
  parameters: {
    layout: "centered"
  },
  title: "Components/UI/Theme Toggle"
});

export const ClosedMenu = meta.story({});

ClosedMenu.test("Is a collapsed menu button reachable with Tab", async ({ canvas, userEvent }) => {
  const trigger = canvas.getByRole("button", { name: "Toggle theme" });

  await userEvent.tab();

  await expect(trigger).toHaveFocus();
  await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
});

ClosedMenu.test("Choosing a theme saves it and closes the menu", async ({ canvas, step, userEvent }) => {
  const trigger = canvas.getByRole("button", { name: "Toggle theme" });

  for (const [label, theme] of [
    ["Light", "light"],
    ["Dark", "dark"],
    ["System", "system"]
  ] as const) {
    await step(`Choose ${label}`, async () => {
      await userEvent.click(trigger);
      await userEvent.click(await screen.findByRole("menuitem", { name: label }));

      await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
      await expect(localStorage.getItem("theme")).toBe(theme);
    });
  }
});

ClosedMenu.test("The keyboard opens the menu and chooses a theme", async ({ canvas, userEvent }) => {
  const trigger = canvas.getByRole("button", { name: "Toggle theme" });

  await userEvent.tab();
  await userEvent.keyboard("{Enter}");
  const light = await screen.findByRole("menuitem", { name: "Light" });
  await waitFor(() => expect(light).toHaveFocus());
  await userEvent.keyboard("{ArrowDown}{Enter}");

  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  await expect(localStorage.getItem("theme")).toBe("dark");
  await waitFor(() => expect(trigger).toHaveFocus());
});

export const OpenMenu = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Toggle theme" }));

    const menu = await screen.findByRole("menu");
    await waitFor(() => expect(menu).toBeVisible());
  }
});

OpenMenu.test("Lists the Light, Dark and System themes", async () => {
  await expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Light", "Dark", "System"]);
});

OpenMenu.test("Escape closes the menu and returns focus to the button", async ({ canvas, userEvent }) => {
  await userEvent.keyboard("{Escape}");

  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  await waitFor(() => expect(canvas.getByRole("button", { name: "Toggle theme" })).toHaveFocus());
});
