const getSectionData = (e, t, r) => ({ id: e, section: t, selector: r }),
  cartDrawer = document.querySelector("cart-drawer");
let sectionsToRender = [];
if (cartDrawer) {
  const e = document.getElementById("main-cart-items")?.dataset.id;
  sectionsToRender = e
    ? [
        getSectionData(
          `#shopify-section-${e}`,
          e,
          `#shopify-section-${e} cart-items`,
        ),
        getSectionData(
          "#cart-counter",
          "cart-counter",
          "#shopify-section-cart-counter",
        ),
        getSectionData(
          "#CartDrawer-Body",
          "cart-drawer",
          "#shopify-section-cart-drawer #CartDrawer-Body",
        ),
      ]
    : [
        getSectionData(
          "#CartDrawer-Body",
          "cart-drawer",
          "#shopify-section-cart-drawer #CartDrawer-Body",
        ),
      ];
} else {
  const e = document.getElementById("main-cart-items")?.dataset.id;
  sectionsToRender = e
    ? [
        getSectionData(
          `#shopify-section-${e}`,
          e,
          `#shopify-section-${e} cart-items`,
        ),
        getSectionData(
          "#cart-counter",
          "cart-counter",
          "#shopify-section-cart-counter",
        ),
      ]
    : [];
}
class CartRemoveButton extends HTMLElement {
  constructor() {
    (super(),
      this.addEventListener("click", (e) => {
        e.preventDefault();
        ((
          this.closest("cart-drawer-items") || this.closest("cart-items")
        ).updateQuantity(this.dataset.index, 0),
          updateFreeShipping());
      }));
  }
}
customElements.define("cart-remove-button", CartRemoveButton);
class CartItems extends HTMLElement {
  constructor() {
    (super(),
      (this.freeShipping = document.querySelectorAll("shipping-bar")),
      (this.currentItemCount = Array.from(
        this.querySelectorAll('[name="updates[]"]'),
      ).reduce((e, t) => e + parseInt(t.value), 0)),
      (this.debouncedOnChange = debounce((e) => {
        this.onChange(e);
      }, 300)),
      this.addEventListener("change", this.debouncedOnChange.bind(this)),
      updateFreeShipping());
  }
  calculateTotalItemCount(e) {
    return e.reduce((e, t) => e + t.quantity, 0);
  }
  onChange(e) {
    "updates[]" === e.target.name &&
      this.updateQuantity(
        e.target.dataset.index,
        e.target.value,
        document.activeElement.getAttribute("name"),
      );
  }
  getSectionsToRender() {
    return sectionsToRender;
  }
  updateQuantity(e, t, r) {
    this.classList.add("is-loading");
    const n = JSON.stringify({
      line: e,
      quantity: t,
      sections: this.getSectionsToRender().map((e) => e.section),
      sections_url: window.location.pathname,
    });
    fetch(`${routes.cart_change_url}`, { ...fetchConfig(), body: n })
      .then((e) => e.text())
      .then((t) => {
        const n = JSON.parse(t);
        (this.getSectionsToRender()?.forEach((e) => {
          const t =
            document.querySelector(e.selector) || document.querySelector(e.id);
          t
            ? n.errors ||
              (t.innerHTML = this.getSectionInnerHTML(
                n.sections[e.section],
                e.selector,
              ))
            : console.error(`Element with selector ${e.selector} not found`);
        }),
          n.errors ||
            (this.totalItemCount = this.calculateTotalItemCount(n.items)),
          this.updateLiveRegions(e, n.item_count, n.errors));
        const s = document.getElementById(`CartItem-${e}`);
        (s &&
          s.querySelector(`[name="${r}"]`) &&
          s.querySelector(`[name="${r}"]`).focus(),
          updateCartCounters(),
          updateFreeShipping());
        if (typeof window.initMsCartDrawer === "function") {
          window.initMsCartDrawer();
        }
      })
      .finally(() => this.classList.remove("is-loading"));
  }
  getSectionInnerHTML(e, t) {
    try {
      const doc = new DOMParser().parseFromString(e, "text/html");
      const el = doc.querySelector(t) || doc.querySelector("#CartDrawer-Body") || doc.querySelector("[data-cart-body]");
      return el ? el.innerHTML : "";
    } catch (err) {
      console.error(err);
      return "";
    }
  }
  updateLiveRegions(e, t, r) {
    (r &&
      document
        .querySelectorAll(`[data-line-item-error][data-line="${e}"]`)
        .forEach((e) => {
          e.innerHTML = r;
        }),
      (this.currentItemCount = t));
  }
}
customElements.define("cart-items", CartItems);
class CartDrawer extends HTMLElement {
  constructor() {
    (super(),
      this.addEventListener(
        "keyup",
        (e) => "ESCAPE" === e.code.toUpperCase() && this.close(),
      ),
      this.setCartLink(),
      this.parentElement.addEventListener("shopify:section:select", () =>
        this.open(),
      ),
      this.parentElement.addEventListener("shopify:section:deselect", () =>
        this.close(),
      ));
  }
  setCartLink() {
    const e = document.querySelector("[data-cart-link]");
    e
      ? (e.setAttribute("role", "button"),
        e.setAttribute("aria-haspopup", "dialog"),
        e.addEventListener("click", (t) => {
          (t.preventDefault(), this.open(e));
        }),
        e.addEventListener("keydown", (t) => {
          "SPACE" === t.code.toUpperCase() &&
            (t.preventDefault(), this.open(e));
        }))
      : console.error("Cart link not found");
  }
  open(e) {
    if (typeof window.initFastrr === "function") {
      window.initFastrr();
    }
    if (typeof window.initMsCartDrawer === "function") {
      window.initMsCartDrawer();
    }
    (e && this.setActiveElement(e),
      this.classList.add("is-visible"),
      (document.querySelector("body").style.overflow = "hidden"),
      this.addEventListener(
        "transitionend",
        () => {
          this.focusOnCartDrawer();
        },
        { once: !0 },
      ),
      setTimeout(() => {
        document.addEventListener("click", this.handleOutsideClick);
      }, 100));
    const t = document.querySelector(".product-recommendations");
    t &&
      (t.classList.contains("hidden")
        ? document
            .querySelector(".cart-drawer-items")
            ?.classList.add("cart-drawer-items__full")
        : document
            .querySelector(".cart-drawer-items")
            ?.classList.remove("cart-drawer-items__full"));
  }
  close() {
    (this.classList.remove("is-visible"),
      (document.querySelector("body").style.overflow = "auto"),
      removeTrapFocus(this.activeElement),
      document.removeEventListener("click", this.handleOutsideClick));
    if (
      !header.classList.contains("menu-open") &&
      "/cart" === window.location.pathname
    ) {
      const e = document.getElementById("CartDrawer-FormSummary");
      e && e.submit();
    }
  }
  handleOutsideClick = (e) => {
    if (e.target && typeof e.target.closest === "function" && e.target.closest("quick-cart-drawer")) {
      return;
    }
    const t = this.querySelector(".cart-drawer__inner");
    t && !t.contains(e.target) && this.close();
  };
  setActiveElement(e) {
    this.activeElement = e;
  }
  focusOnCartDrawer() {
    const e = this.firstElementChild,
      t = this.querySelector("[data-drawer-close]");
    trapFocus(e, t);
  }
  renderContents(e, t = !0) {
    this.getSectionsToRender()?.forEach((item) => {
      const targetEl =
        document.querySelector(item.id) || document.querySelector(item.selector);
      if (targetEl && e.sections && e.sections[item.section]) {
        const inner = this.getSectionInnerHTML(
          e.sections[item.section],
          item.selector,
        );
        if (inner) {
          targetEl.innerHTML = inner;
        }
      }
    });
    if (typeof updateCartCounters === "function") updateCartCounters();
    if (typeof updateFreeShipping === "function") updateFreeShipping();
    if (typeof window.initMsCartDrawer === "function") window.initMsCartDrawer();
    t && this.open();
  }
  getSectionsToRender() {
    return sectionsToRender;
  }
  getSectionInnerHTML(e, t) {
    try {
      const doc = new DOMParser().parseFromString(e, "text/html");
      const el = doc.querySelector(t) || doc.querySelector("#CartDrawer-Body") || doc.querySelector("[data-cart-body]");
      return el ? el.innerHTML : "";
    } catch (err) {
      console.error(err);
      return "";
    }
  }
}
customElements.define("cart-drawer", CartDrawer);
class CartDrawerItems extends CartItems {
  getSectionsToRender() {
    return sectionsToRender;
  }
}
customElements.define("cart-drawer-items", CartDrawerItems);

// Global click handler for recommendation ADD buttons
document.addEventListener("click", function (e) {
  const btn = e.target.closest(
    ".js-cart-quick-add-btn, .custom-add-btn, .quick-cart-drawer__trigger--recommendations",
  );
  if (!btn) return;
  if (btn.hasAttribute("disabled") || btn.classList.contains("is--loading")) {
    e.preventDefault();
    e.stopPropagation();
    return;
  }

  const hasMultipleVariants =
    btn.dataset.hasMultipleVariants === "true" ||
    (btn.classList.contains("quick-cart-drawer__trigger") && !btn.dataset.variantId);
  const productUrl = btn.dataset.productUrl;
  const variantId = btn.dataset.variantId;
  const quickCartDrawer = document.querySelector("quick-cart-drawer");

  if (hasMultipleVariants && quickCartDrawer && productUrl) {
    e.preventDefault();
    e.stopPropagation();
    quickCartDrawer.fetchProductForQuickCartDrawer(e, btn);
    return;
  }

  if (variantId) {
    e.preventDefault();
    e.stopPropagation();
    btn.setAttribute("disabled", "disabled");
    const originalContent = btn.innerHTML;
    btn.innerHTML = `<span>⏳</span> ADDING...`;

    const cart = document.querySelector("cart-drawer");
    const formData = new FormData();
    formData.append("id", variantId);
    formData.append("quantity", "1");

    if (cart && typeof cart.getSectionsToRender === "function") {
      formData.append(
        "sections",
        cart
          .getSectionsToRender()
          .map((s) => s.section)
          .join(","),
      );
      formData.append("sections_url", window.location.pathname);
    }

    const addUrl = window.routes?.cart_add_url || "/cart/add.js";

    fetch(addUrl, {
      method: "POST",
      headers: {
        "X-Requested-With": "XMLHttpRequest",
        Accept: "application/json",
      },
      body: formData,
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.errors) {
          console.error("Cart add error:", data.errors);
          btn.innerHTML = originalContent;
          btn.removeAttribute("disabled");
        } else {
          if (cart && typeof cart.renderContents === "function") {
            cart.renderContents(data);
          }
          if (typeof updateCartCounters === "function") updateCartCounters();
          if (typeof updateFreeShipping === "function") updateFreeShipping();

          btn.innerHTML = `Added &#10003;`;
          setTimeout(() => {
            btn.innerHTML = originalContent;
            btn.removeAttribute("disabled");
          }, 1500);
        }
      })
      .catch((err) => {
        console.error("Cart add exception:", err);
        btn.innerHTML = originalContent;
        btn.removeAttribute("disabled");
      });
  }
});

/* Mainstreet-inspired Cart Drawer Interactive Controller */
(function () {
  let holdInterval = null;

  function addBusinessDays(daysToAdd) {
    const d = new Date();
    let added = 0;
    while (added < daysToAdd) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() !== 0) added++;
    }
    return d.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  }

  function formatMoneyInr(paise, currencyPrefix) {
    const rupees = Math.round(paise / 100);
    return `${currencyPrefix}${rupees.toLocaleString("en-IN")}`;
  }

  function detectCurrencyPrefix(bodyEl) {
    const subEl = bodyEl.querySelector("[data-cart-total-price]");
    if (subEl) {
      const txt = subEl.textContent.trim();
      const match = txt.match(/^([^\d\s]+\s?)/);
      if (match) return match[1];
    }
    return "Rs. ";
  }

  function syncHoldTimer() {
    if (holdInterval) {
      clearInterval(holdInterval);
      holdInterval = null;
    }
    const timerEl = document.querySelector("[data-ms-hold-timer]");
    if (!timerEl) {
      sessionStorage.removeItem("umk_ms_hold_end");
      return;
    }
    let endTs = parseInt(sessionStorage.getItem("umk_ms_hold_end") || "0", 10);
    const now = Date.now();
    if (!endTs || endTs <= now || endTs - now > 600000) {
      endTs = now + 10 * 60 * 1000;
      sessionStorage.setItem("umk_ms_hold_end", String(endTs));
    }
    const renderTick = () => {
      const el = document.querySelector("[data-ms-hold-timer]");
      if (!el) {
        if (holdInterval) clearInterval(holdInterval);
        return;
      }
      const rem = Math.max(0, Math.floor((endTs - Date.now()) / 1000));
      const m = Math.floor(rem / 60);
      const s = String(rem % 60).padStart(2, "0");
      el.textContent = `${m}:${s}`;
      if (rem === 0 && holdInterval) {
        clearInterval(holdInterval);
      }
    };
    renderTick();
    holdInterval = setInterval(renderTick, 1000);
  }

  function syncStepperStates(root) {
    root.querySelectorAll(".mscart-step quantity-input").forEach((qi) => {
      const input = qi.querySelector("input.quantity__input");
      const decBtn = qi.querySelector('button[name="decrement"]');
      const incBtn = qi.querySelector('button[name="increment"]');
      if (!input) return;
      const val = parseInt(input.value || "1", 10);
      const min = parseInt(input.getAttribute("min") || "1", 10);
      const max = parseInt(input.getAttribute("max") || "99", 10);
      if (decBtn) {
        const atMin = val <= min;
        decBtn.disabled = atMin;
        decBtn.classList.toggle("is-disabled", atMin);
      }
      if (incBtn) {
        const atMax = val >= max;
        incBtn.disabled = atMax;
        incBtn.classList.toggle("is-disabled", atMax);
      }
    });
  }

  function syncWishlistButtons(root) {
    if (!window.Wishlist || typeof window.Wishlist.getItems !== "function") return;
    const saved = window.Wishlist.getItems();
    root.querySelectorAll(".js-ms-save-wishlist").forEach((btn) => {
      const handle = btn.dataset.productHandle;
      if (handle && saved.includes(handle)) {
        btn.classList.add("is-saved");
        btn.textContent = "Saved \u2713";
      } else {
        btn.classList.remove("is-saved");
        btn.textContent = "Save To Wishlist";
      }
    });
  }

  function initMsCartDrawer() {
    const bodyEl = document.getElementById("CartDrawer-Body");
    if (!bodyEl) return;

    const subtotal = parseInt(bodyEl.dataset.subtotal || "0", 10);
    const compareTotal = parseInt(bodyEl.dataset.compareTotal || "0", 10);
    const savings = parseInt(bodyEl.dataset.savings || "0", 10);
    const stdFee = parseInt(bodyEl.dataset.stdFee || "0", 10);
    const expFee = parseInt(bodyEl.dataset.expFee || "149900", 10);
    const hasInstant = bodyEl.dataset.hasInstant === "true";
    const prefix = detectCurrencyPrefix(bodyEl);

    const deliveryMode = sessionStorage.getItem("umk_ms_delivery") || "standard";
    const storedPayMode = sessionStorage.getItem("umk_ms_payment") || "online";
    const paymentMode = storedPayMode === "emi" ? "emi" : "online";

    const expressDateStr = addBusinessDays(2);
    const instantDateStr = addBusinessDays(2);
    const stdDateStr = addBusinessDays(7);

    const stdDateEl = bodyEl.querySelector("[data-ms-std-date]");
    if (stdDateEl) stdDateEl.textContent = stdDateStr;
    const expDateEl = bodyEl.querySelector("[data-ms-exp-date]");
    if (expDateEl) expDateEl.textContent = expressDateStr;

    const heroDateEl = bodyEl.querySelector("[data-ms-hero-date]");
    if (heroDateEl) {
      heroDateEl.textContent =
        deliveryMode === "express" || hasInstant ? expressDateStr : stdDateStr;
    }

    bodyEl.querySelectorAll('[data-ms-eta-date="instant"]').forEach((el) => {
      el.textContent = instantDateStr;
    });
    bodyEl.querySelectorAll('[data-ms-eta-date="sourced"]').forEach((el) => {
      el.textContent = deliveryMode === "express" ? expressDateStr : stdDateStr;
    });

    bodyEl.querySelectorAll(".js-ms-delivery-opt").forEach((btn) => {
      btn.setAttribute(
        "aria-pressed",
        btn.dataset.deliveryMode === deliveryMode ? "true" : "false",
      );
    });
    bodyEl.querySelectorAll(".js-ms-payment-opt").forEach((btn) => {
      btn.setAttribute(
        "aria-pressed",
        btn.dataset.paymentMode === paymentMode ? "true" : "false",
      );
    });

    const activeShippingFee = deliveryMode === "express" ? expFee : stdFee;
    const grandTotal = subtotal + activeShippingFee;

    const shipLabelEl = bodyEl.querySelector("[data-ms-shipping-label]");
    const shipValEl = bodyEl.querySelector("[data-ms-shipping-val]");
    if (shipLabelEl) {
      shipLabelEl.textContent =
        deliveryMode === "express" ? "Express Delivery" : "Standard Shipping";
    }
    if (shipValEl) {
      shipValEl.textContent =
        activeShippingFee === 0
          ? "Free"
          : formatMoneyInr(activeShippingFee, prefix);
    }

    const formattedGrand = formatMoneyInr(grandTotal, prefix);
    const grandEl = bodyEl.querySelector("[data-ms-grand-total]");
    if (grandEl) grandEl.textContent = formattedGrand;

    const stickyEl = bodyEl.querySelector("[data-ms-sticky-total]");
    if (stickyEl) stickyEl.textContent = formattedGrand;

    const payOnlineEl = bodyEl.querySelector("[data-ms-pay-online-price]");
    if (payOnlineEl) payOnlineEl.textContent = formattedGrand;
    const payEmiEl = bodyEl.querySelector("[data-ms-pay-emi-price]");
    if (payEmiEl) {
      payEmiEl.textContent = `${formatMoneyInr(Math.round(grandTotal / 3), prefix)}/mo`;
    }

    const grandWasEl = bodyEl.querySelector("[data-ms-grand-was]");
    const grandPctEl = bodyEl.querySelector("[data-ms-grand-pct]");
    if (grandWasEl && savings > 0 && compareTotal > subtotal) {
      const origWithShip = compareTotal + activeShippingFee;
      grandWasEl.textContent = formatMoneyInr(origWithShip, prefix);
      if (grandPctEl && origWithShip > grandTotal) {
        const pct = Math.round(((origWithShip - grandTotal) / origWithShip) * 100);
        grandPctEl.textContent = `${pct}% Off`;
      }
    }

    syncStepperStates(bodyEl);
    syncWishlistButtons(bodyEl);
    syncHoldTimer();
  }

  window.initMsCartDrawer = initMsCartDrawer;

  document.addEventListener("click", (e) => {
    const delBtn = e.target.closest(".js-ms-delivery-opt");
    if (delBtn) {
      e.preventDefault();
      sessionStorage.setItem(
        "umk_ms_delivery",
        delBtn.dataset.deliveryMode || "standard",
      );
      initMsCartDrawer();
      return;
    }

    const payBtn = e.target.closest(".js-ms-payment-opt");
    if (payBtn) {
      e.preventDefault();
      sessionStorage.setItem(
        "umk_ms_payment",
        payBtn.dataset.paymentMode || "online",
      );
      initMsCartDrawer();
      return;
    }

    const wishBtn = e.target.closest(".js-ms-save-wishlist");
    if (wishBtn) {
      e.preventDefault();
      const handle = wishBtn.dataset.productHandle;
      if (handle && window.Wishlist && typeof window.Wishlist.addItem === "function") {
        window.Wishlist.addItem(handle);
        wishBtn.classList.add("is-saved");
        wishBtn.textContent = "Saved \u2713";
      }
      return;
    }

    const arrowBtn = e.target.closest(".js-ms-banner-prev, .js-ms-banner-next");
    if (arrowBtn) {
      e.preventDefault();
      const wrap = arrowBtn.closest(".mscart-banner-wrap");
      if (!wrap) return;
      const slides = Array.from(wrap.querySelectorAll("[data-ms-banner-slide]"));
      if (slides.length <= 1) return;
      const currentIdx = slides.findIndex((s) => !s.classList.contains("hidden"));
      const activeIdx = currentIdx >= 0 ? currentIdx : 0;
      const dir = arrowBtn.classList.contains("js-ms-banner-next") ? 1 : -1;
      const nextIdx = (activeIdx + dir + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle("hidden", i !== nextIdx));
    }
  });

  document.addEventListener("DOMContentLoaded", initMsCartDrawer);
})();
