(() => {
  "use strict";
  const root = document.documentElement;
  const control = document.querySelector("[data-theme-controls]");
  if (!control) return;
  const toggle = control.querySelector("[data-theme-toggle]");
  const auto = control.querySelector("[data-theme-system]");
  if (!toggle || !auto) return;
  const key = "0xfieldbook-theme";
  const system = matchMedia("(prefers-color-scheme: dark)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const valid = p => p === "light" || p === "dark" || p === "system";
  const resolve = p => p === "system" ? (system.matches ? "dark" : "light") : p;
  let preference = valid(root.dataset.themePreference) ? root.dataset.themePreference : "system";
  let busy = false;
  let deferred = null;

  function apply(p) {
    preference = valid(p) ? p : "system";
    root.dataset.themePreference = preference;
    root.dataset.theme = resolve(preference);
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    toggle.setAttribute("aria-label", "Switch to " + next + " mode");
    toggle.title = "Switch to " + next + " mode";
    auto.setAttribute("aria-pressed", String(preference === "system"));
  }

  async function choose(p, origin) {
    if (busy) return;
    try { localStorage.setItem(key, p); } catch {}
    if (root.dataset.theme === resolve(p) || reduced.matches ||
        typeof document.startViewTransition !== "function" ||
        typeof root.animate !== "function") {
      apply(p);
      return;
    }
    busy = true;
    let transition;
    const box = origin.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const radius = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)));
    const initialRadius = origin === toggle ? 24 : Math.max(box.width, box.height) / 2;
    root.dataset.themeTransitioning = "";
    toggle.dataset.revealSuppressed = "";
    try {
      transition = document.startViewTransition(() => apply(p));
      await transition.ready;
      const animation = root.animate(
        { clipPath: ["circle(" + initialRadius + "px at " + x + "px " + y + "px)",
          "circle(" + radius + "px at " + x + "px " + y + "px)"] },
        { duration: 600, easing: "cubic-bezier(0.22, 0.8, 0.22, 1)", fill: "both",
          pseudoElement: "::view-transition-new(root)" }
      );
      await animation.finished;
      await transition.finished;
    } catch {
      if (transition) {
        try { transition.skipTransition(); await transition.finished; } catch {}
      }
      apply(p);
    } finally {
      delete root.dataset.themeTransitioning;
      busy = false;
      if (!toggle.matches(":hover") && !toggle.matches(":focus-visible")) delete toggle.dataset.revealSuppressed;
      if (deferred !== null) { const pending = deferred; deferred = null; apply(pending); }
    }
  }
  function sync(p) {
    if (busy) deferred = p;
    else apply(p);
  }
  toggle.addEventListener("click", () => choose(root.dataset.theme === "dark" ? "light" : "dark", toggle));
  auto.addEventListener("click", () => choose("system", auto));
  toggle.addEventListener("pointerleave", () => { if (!busy) delete toggle.dataset.revealSuppressed; });
  toggle.addEventListener("blur", () => { if (!busy) delete toggle.dataset.revealSuppressed; });
  const systemChanged = () => { if ((deferred ?? preference) === "system") sync("system"); };
  if (system.addEventListener) system.addEventListener("change", systemChanged);
  else if (system.addListener) system.addListener(systemChanged);
  window.addEventListener("storage", event => {
    if (event.key === key || event.key === null) {
      sync(valid(event.newValue) ? event.newValue : "system");
    }
  });
  apply(preference);
  control.dataset.ready = "";
})();
