import { quickArt } from "../lib/categories";

/**
 * Static hero art: the app's 3D renders and two price tags in the landing's tag shape.
 * Plain images and CSS, so the first paint carries no WebGL cost.
 */
export function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="hero-collage">
        <img className="c1" src={quickArt("biggest")} alt="" width={240} height={240} fetchPriority="high" />
        <img className="c2" src={quickArt("ending")} alt="" width={240} height={240} />
        <img className="c3" src={quickArt("new")} alt="" width={240} height={240} />
        <span className="hero-tag t1">-40%</span>
        <span className="hero-tag t2">-25%</span>
      </div>
    </div>
  );
}
