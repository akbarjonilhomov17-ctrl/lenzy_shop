const L = require("../src/lenzyLogic");

describe("parseUsers", () => {
  test("parses a valid users JSON blob", () => {
    const raw = JSON.stringify({ alice: { email: "a@b.c", password: "secret" } });
    expect(L.parseUsers(raw)).toEqual({
      ok: true,
      users: { alice: { email: "a@b.c", password: "secret" } },
    });
  });

  test("returns an empty object for null / empty input", () => {
    expect(L.parseUsers(null)).toEqual({ ok: true, users: {} });
    expect(L.parseUsers("")).toEqual({ ok: true, users: {} });
  });

  test("flags corrupt JSON and falls back to an empty object", () => {
    expect(L.parseUsers("{not json")).toEqual({ ok: false, users: {} });
  });
});

describe("validateLogin", () => {
  const users = { bob: { email: "bob@x.com", password: "hunter2" } };

  test("rejects when username or password is missing", () => {
    expect(L.validateLogin("", "hunter2", users)).toEqual({
      ok: false,
      error: L.ERRORS.LOGIN_EMPTY,
    });
    expect(L.validateLogin("bob", "", users)).toEqual({
      ok: false,
      error: L.ERRORS.LOGIN_EMPTY,
    });
  });

  test("rejects an unknown username", () => {
    expect(L.validateLogin("nobody", "hunter2", users)).toEqual({
      ok: false,
      error: L.ERRORS.LOGIN_BAD,
    });
  });

  test("rejects a wrong password", () => {
    expect(L.validateLogin("bob", "wrong", users)).toEqual({
      ok: false,
      error: L.ERRORS.LOGIN_BAD,
    });
  });

  test("accepts correct credentials and returns the user", () => {
    expect(L.validateLogin("bob", "hunter2", users)).toEqual({
      ok: true,
      user: { uname: "bob", email: "bob@x.com" },
    });
  });

  test("treats a missing users map as no users", () => {
    expect(L.validateLogin("bob", "hunter2")).toEqual({
      ok: false,
      error: L.ERRORS.LOGIN_BAD,
    });
  });
});

describe("validateRegister", () => {
  const users = { taken: { email: "t@x.com", password: "abcdef" } };

  test("rejects missing fields", () => {
    expect(L.validateRegister("", "u", "abcdef", users).error).toBe(
      L.ERRORS.REG_EMPTY,
    );
    expect(L.validateRegister("e@x.com", "", "abcdef", users).error).toBe(
      L.ERRORS.REG_EMPTY,
    );
    expect(L.validateRegister("e@x.com", "u", "", users).error).toBe(
      L.ERRORS.REG_EMPTY,
    );
  });

  test("rejects an email without an @", () => {
    expect(L.validateRegister("bademail", "u", "abcdef", users).error).toBe(
      L.ERRORS.REG_EMAIL,
    );
  });

  test("rejects a password shorter than the minimum length", () => {
    const short = "a".repeat(L.MIN_PASSWORD_LENGTH - 1);
    expect(L.validateRegister("e@x.com", "u", short, users).error).toBe(
      L.ERRORS.REG_PASS,
    );
  });

  test("rejects an already-taken username", () => {
    expect(
      L.validateRegister("e@x.com", "taken", "abcdef", users).error,
    ).toBe(L.ERRORS.REG_TAKEN);
  });

  test("accepts a valid, unique registration", () => {
    expect(L.validateRegister("new@x.com", "fresh", "abcdef", users)).toEqual({
      ok: true,
    });
  });

  test("accepts when password is exactly the minimum length", () => {
    const exact = "a".repeat(L.MIN_PASSWORD_LENGTH);
    expect(L.validateRegister("e@x.com", "u", exact, {}).ok).toBe(true);
  });
});

describe("cart operations", () => {
  const a = { id: "a", name: "Alpha", price: 1.5 };
  const b = { id: "b", name: "Beta", price: 2.25 };

  describe("isInCart", () => {
    test("detects presence and absence by id", () => {
      expect(L.isInCart([a], a)).toBe(true);
      expect(L.isInCart([a], b)).toBe(false);
      expect(L.isInCart(undefined, a)).toBe(false);
    });
  });

  describe("addToCart", () => {
    test("adds a new product and returns a new array", () => {
      const start = [a];
      const { cart, added } = L.addToCart(start, b);
      expect(added).toBe(true);
      expect(cart).toEqual([a, b]);
      expect(start).toEqual([a]); // original untouched
    });

    test("does not add a duplicate", () => {
      const { cart, added } = L.addToCart([a], a);
      expect(added).toBe(false);
      expect(cart).toEqual([a]);
    });

    test("handles an undefined starting cart", () => {
      expect(L.addToCart(undefined, a)).toEqual({ cart: [a], added: true });
    });
  });

  describe("toggleCheck", () => {
    test("adds an id when absent", () => {
      const next = L.toggleCheck(new Set(), "a");
      expect(next.has("a")).toBe(true);
    });

    test("removes an id when present", () => {
      const next = L.toggleCheck(new Set(["a"]), "a");
      expect(next.has("a")).toBe(false);
    });

    test("returns a new Set without mutating the input", () => {
      const original = new Set(["a"]);
      const next = L.toggleCheck(original, "b");
      expect(original.has("b")).toBe(false);
      expect(next.has("a")).toBe(true);
      expect(next.has("b")).toBe(true);
    });
  });

  describe("computeTotal", () => {
    test("sums only the checked items", () => {
      expect(L.computeTotal([a, b], new Set(["b"]))).toBeCloseTo(2.25);
      expect(L.computeTotal([a, b], new Set(["a", "b"]))).toBeCloseTo(3.75);
    });

    test("returns 0 when nothing is checked", () => {
      expect(L.computeTotal([a, b], new Set())).toBe(0);
    });

    test("handles empty / undefined inputs", () => {
      expect(L.computeTotal([], new Set(["a"]))).toBe(0);
      expect(L.computeTotal(undefined, new Set(["a"]))).toBe(0);
      expect(L.computeTotal([a], undefined)).toBe(0);
    });
  });
});

describe("filterProducts", () => {
  const list = [
    { name: "City Building Pack" },
    { name: "Car Model Premium" },
    { name: "Tree & Nature Set" },
  ];

  test("returns the full list (copy) for an empty query", () => {
    const result = L.filterProducts(list, "");
    expect(result).toEqual(list);
    expect(result).not.toBe(list);
  });

  test("matches case-insensitively on a substring", () => {
    expect(L.filterProducts(list, "car")).toEqual([
      { name: "Car Model Premium" },
    ]);
    expect(L.filterProducts(list, "PACK")).toEqual([
      { name: "City Building Pack" },
    ]);
  });

  test("returns an empty array when nothing matches", () => {
    expect(L.filterProducts(list, "zzz")).toEqual([]);
  });

  test("handles an undefined list", () => {
    expect(L.filterProducts(undefined, "car")).toEqual([]);
  });
});

describe("price formatting", () => {
  test("formatPrice renders two decimal places with a leading $", () => {
    expect(L.formatPrice(1.5)).toBe("$1.50");
    expect(L.formatPrice(0)).toBe("$0.00");
    expect(L.formatPrice(19.99)).toBe("$19.99");
  });

  test("displayPrice prefers an explicit qty label", () => {
    expect(L.displayPrice({ qty: "40 R$", price: 0.59 })).toBe("40 R$");
  });

  test("displayPrice falls back to the formatted price when no qty", () => {
    expect(L.displayPrice({ price: 4.99 })).toBe("$4.99");
  });
});
