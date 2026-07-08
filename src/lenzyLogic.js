/*
 * LENZY SHOP — core business logic.
 *
 * This module holds the pure, DOM-independent logic used by index.html
 * (authentication/registration validation, cart operations, product
 * search filtering and price formatting). Keeping it separate lets the
 * same code run in the browser (via a <script> tag, exposed as
 * window.LenzyLogic) and in Node for unit testing.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.LenzyLogic = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var ERRORS = {
    LOGIN_EMPTY: "Username va parolni kiriting",
    LOGIN_BAD: "Username yoki parol noto'g'ri",
    REG_EMPTY: "Barcha maydonlarni to'ldiring",
    REG_EMAIL: "Email noto'g'ri formatda",
    REG_PASS: "Parol kamida 6 ta belgi bo'lsin",
    REG_TAKEN: "Bu username band, boshqa nom tanlang",
  };

  var MIN_PASSWORD_LENGTH = 6;

  /**
   * Parse the stored users blob. Mirrors getUsers(): any malformed JSON
   * yields an empty object rather than throwing.
   * @param {string|null} raw
   * @returns {{ok: boolean, users: Object}} ok=false signals the caller
   *   should clear the corrupt storage key.
   */
  function parseUsers(raw) {
    try {
      return { ok: true, users: JSON.parse(raw || "{}") };
    } catch (e) {
      return { ok: false, users: {} };
    }
  }

  /**
   * Validate a login attempt against the known users map.
   * @param {string} uname
   * @param {string} pass
   * @param {Object} users
   * @returns {{ok: boolean, error?: string, user?: {uname: string, email: string}}}
   */
  function validateLogin(uname, pass, users) {
    users = users || {};
    if (!uname || !pass) {
      return { ok: false, error: ERRORS.LOGIN_EMPTY };
    }
    var user = users[uname];
    if (!user || user.password !== pass) {
      return { ok: false, error: ERRORS.LOGIN_BAD };
    }
    return { ok: true, user: { uname: uname, email: user.email } };
  }

  /**
   * Validate a registration attempt.
   * @param {string} email
   * @param {string} uname
   * @param {string} pass
   * @param {Object} users
   * @returns {{ok: boolean, error?: string}}
   */
  function validateRegister(email, uname, pass, users) {
    users = users || {};
    if (!email || !uname || !pass) {
      return { ok: false, error: ERRORS.REG_EMPTY };
    }
    if (email.indexOf("@") === -1) {
      return { ok: false, error: ERRORS.REG_EMAIL };
    }
    if (pass.length < MIN_PASSWORD_LENGTH) {
      return { ok: false, error: ERRORS.REG_PASS };
    }
    if (users[uname]) {
      return { ok: false, error: ERRORS.REG_TAKEN };
    }
    return { ok: true };
  }

  /**
   * Whether a product is already in the cart (matched by id).
   * @param {Array<{id: string}>} cart
   * @param {{id: string}} prod
   * @returns {boolean}
   */
  function isInCart(cart, prod) {
    return (cart || []).some(function (c) {
      return c.id === prod.id;
    });
  }

  /**
   * Add a product to the cart, de-duplicating by id.
   * Returns a new cart array plus whether the item was added.
   * @param {Array} cart
   * @param {{id: string}} prod
   * @returns {{cart: Array, added: boolean}}
   */
  function addToCart(cart, prod) {
    cart = cart || [];
    if (isInCart(cart, prod)) {
      return { cart: cart, added: false };
    }
    return { cart: cart.concat([prod]), added: true };
  }

  /**
   * Toggle the "checked" state of a product id in a Set, returning a new Set.
   * @param {Set<string>} checked
   * @param {string} id
   * @returns {Set<string>}
   */
  function toggleCheck(checked, id) {
    var next = new Set(checked);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    return next;
  }

  /**
   * Sum the prices of the checked items in the cart.
   * @param {Array<{id: string, price: number}>} cart
   * @param {Set<string>} checked
   * @returns {number}
   */
  function computeTotal(cart, checked) {
    return (cart || []).reduce(function (sum, p) {
      return checked && checked.has(p.id) ? sum + p.price : sum;
    }, 0);
  }

  /**
   * Case-insensitive substring filter over a product list by name.
   * @param {Array<{name: string}>} list
   * @param {string} q
   * @returns {Array} full list when q is empty/falsy, otherwise the matches.
   */
  function filterProducts(list, q) {
    list = list || [];
    if (!q) {
      return list.slice();
    }
    var needle = q.toLowerCase();
    return list.filter(function (p) {
      return p.name.toLowerCase().indexOf(needle) !== -1;
    });
  }

  /**
   * Format a numeric price as a "$X.XX" string.
   * @param {number} price
   * @returns {string}
   */
  function formatPrice(price) {
    return "$" + Number(price).toFixed(2);
  }

  /**
   * The price label shown on a product card: an explicit qty label
   * (e.g. "40 R$") when present, otherwise the formatted price.
   * @param {{qty?: string, price: number}} p
   * @returns {string}
   */
  function displayPrice(p) {
    return p.qty || formatPrice(p.price);
  }

  return {
    ERRORS: ERRORS,
    MIN_PASSWORD_LENGTH: MIN_PASSWORD_LENGTH,
    parseUsers: parseUsers,
    validateLogin: validateLogin,
    validateRegister: validateRegister,
    isInCart: isInCart,
    addToCart: addToCart,
    toggleCheck: toggleCheck,
    computeTotal: computeTotal,
    filterProducts: filterProducts,
    formatPrice: formatPrice,
    displayPrice: displayPrice,
  };
});
