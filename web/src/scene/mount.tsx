import { createRoot } from "react-dom/client";
import { Scene } from "./Scene";

export async function mountScene(tier: "high" | "low", progress: { current: number }): Promise<void> {
  const el = document.getElementById("scene");
  if (!el) return;
  // Labels are real 3D text from a bundled typeface, so nothing waits for web fonts.
  createRoot(el).render(<Scene tier={tier} progress={progress} />);
}
