import "./styles/site.css";

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  import("./scroll").then(async (m) => {
    await document.fonts.ready.catch(() => undefined);
    m.initSmoothScroll();
    m.revealTitles();
    m.initReveals();
  });
}
