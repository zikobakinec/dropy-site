// The page's one orchestrated moment (gsap, loaded after first paint): the hero's
// search box, chips and figures settle in once, and the deal count counts up.
// The headline is never hidden, so it stays the first thing painted (LCP).
export function playHeroIntro(root: HTMLElement, total: number): () => void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  let killed = false;
  let cleanup = () => {};
  void import("gsap").then(({ gsap }) => {
    if (killed) return;
    const ctx = gsap.context(() => {
      gsap.from([root.querySelector(".hero-search"), ...root.querySelectorAll(".hero-chips > *")], {
        y: 14,
        opacity: 0,
        duration: 0.55,
        ease: "power3.out",
        stagger: 0.04,
        clearProps: "transform,opacity",
      });
      const num = root.querySelector<HTMLElement>("[data-count]");
      if (num && total > 0) {
        const v = { n: Math.round(total * 0.6) };
        gsap.to(v, {
          n: total,
          duration: 1.1,
          delay: 0.25,
          ease: "power2.out",
          onUpdate: () => {
            num.textContent = Math.round(v.n).toLocaleString(document.documentElement.lang || "az");
          },
        });
      }
    }, root);
    cleanup = () => ctx.revert();
  });
  return () => {
    killed = true;
    cleanup();
  };
}
