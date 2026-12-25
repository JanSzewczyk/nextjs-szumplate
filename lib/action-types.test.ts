import { isActionFailed, isActionSuccess, type RedirectAction } from "~/lib/action-types";

describe("action result guards", () => {
  test("recognises a successful result", () => {
    const result = { data: 1, success: true as const };

    expect(isActionSuccess(result)).toBe(true);
    expect(isActionFailed(result)).toBe(false);
  });

  test("recognises a failed result", () => {
    const result = { error: "Nope", success: false as const };

    expect(isActionFailed(result)).toBe(true);
    expect(isActionSuccess(result)).toBe(false);
  });

  test("reads the failure a redirecting action returns", async () => {
    const action: RedirectAction = Promise.resolve({ error: "Nope", success: false as const });

    const result = await action;

    expect(isActionFailed(result)).toBe(true);
  });
});
