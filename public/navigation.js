(() => {
  "use strict";
  const root = document.querySelector("[data-mobile-nav]");
  if (!root) return;
  const dialog = root.querySelector("dialog");
  const opener = root.querySelector("[data-menu-open]");
  const close = root.querySelector("[data-menu-close]");
  const fallback = root.querySelector("[data-menu-fallback]");
  const links = root.querySelector("[data-menu-links]");
  const body = root.querySelector("[data-menu-body]");
  if (!dialog || typeof dialog.showModal !== "function" || !opener || !close || !fallback || !links || !body) return;
  const compact = matchMedia("(max-width: 1023px)");
  body.append(links);
  fallback.hidden = true;
  opener.hidden = false;
  function hide() { if (dialog.open) dialog.close(); }
  function reset() {
    opener.setAttribute("aria-expanded", "false");
    delete document.documentElement.dataset.navModalOpen;
    if (compact.matches) opener.focus({preventScroll:true});
    else {
      const active = document.querySelector('.sidebar a[aria-current="page"]') || document.querySelector(".sidebar-brand");
      if (active) active.focus({preventScroll:true});
    }
  }
  opener.addEventListener("click", () => {
    if (!compact.matches || dialog.open) return;
    try {
      dialog.showModal();
      opener.setAttribute("aria-expanded", "true");
      document.documentElement.dataset.navModalOpen = "";
    } catch {
      // Restore a working disclosure if the native modal cannot be opened.
      fallback.append(links);
      fallback.hidden = false;
      fallback.open = true;
      opener.hidden = true;
      fallback.querySelector("summary")?.focus();
    }
  });
  close.addEventListener("click", hide);
  dialog.addEventListener("close", reset);
  dialog.addEventListener("click", event => { if (event.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) hide();
  }});
  links.addEventListener("click", event => {
    if (event.target.closest("a") && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) hide();
  });
  const resize = () => { if (!compact.matches) hide(); };
  if (compact.addEventListener) compact.addEventListener("change", resize);
  else compact.addListener(resize);
})();
