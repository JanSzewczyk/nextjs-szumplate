import { expect, screen, waitFor } from "storybook/test";
import preview from "~/.storybook/preview";
import { ThemeToggle } from "./theme-toggle";

const meta = preview.meta({
  component: ThemeToggle,
  parameters: {
    layout: "centered"
  },
  title: "Components/UI/Theme Toggle"
});

export const ThemeToggleStory = meta.story({ name: "Theme Toggle" });

ThemeToggleStory.test("Opens a menu with the three themes", async ({ canvas, userEvent }) => {
  await userEvent.click(canvas.getByRole("button", { name: "Toggle theme" }));

  const menu = await screen.findByRole("menu");
  await waitFor(() => expect(menu).toBeVisible());
  await expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Light", "Dark", "System"]);
});

ThemeToggleStory.test("Choosing a theme saves it and closes the menu", async ({ canvas, step, userEvent }) => {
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

ThemeToggleStory.test("Works with the keyboard", async ({ canvas, userEvent }) => {
  const trigger = canvas.getByRole("button", { name: "Toggle theme" });

  trigger.focus();
  await userEvent.keyboard("{Enter}");
  const light = await screen.findByRole("menuitem", { name: "Light" });
  await waitFor(() => expect(light).toHaveFocus());
  await userEvent.keyboard("{ArrowDown}{Enter}");

  await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
  await expect(localStorage.getItem("theme")).toBe("dark");
  await waitFor(() => expect(trigger).toHaveFocus());
});
