let finishing = false;

/** Called only when the initial Suspense tree has committed, not on every route. */
export function finishStartup() {
  const screen = document.getElementById("app-startup");
  const root = document.getElementById("root");
  if (!screen || !root || finishing) return;
  finishing = true;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const started = Number(screen.dataset.started ?? 0);
  // A short brand introduction on a hard load; slow bundles keep the screen open.
  const remaining = reduced ? 0 : Math.max(0, 1050 - (performance.now() - started));
  window.setTimeout(() => {
    screen.dataset.state = "leaving";
    root.removeAttribute("aria-hidden");
    root.removeAttribute("inert");
    root.setAttribute("data-brand-reveal", "");
    window.setTimeout(() => {
      root.removeAttribute("inert");
      root.removeAttribute("data-brand-reveal");
      screen.remove();
      window.dispatchEvent(new Event("skillflow:startup-complete"));
    }, reduced ? 0 : 560);
  }, remaining);
}
