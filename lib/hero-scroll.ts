export const clampProgress = (value: number) => Math.max(0, Math.min(1, value));
export const smoothProgress = (value: number) => value * value * (3 - 2 * value);

export function applyHeroScroll(container: HTMLElement, progress: number, reduced: boolean) {
  const blur = reduced ? 0 : smoothProgress(clampProgress((progress - .03) / .49));
  const heading = reduced ? 1 : smoothProgress(clampProgress((progress - .3) / .24));
  container.style.setProperty("--hero-scroll-blur", `${blur * (innerWidth <= 600 ? 10 : 18)}px`);
  container.style.setProperty("--hero-scroll-dim", String(blur * .62));
  container.style.setProperty("--hero-copy-opacity", String(reduced ? 1 : 1 - smoothProgress(clampProgress((progress - .03) / .25))));
  container.style.setProperty("--stats-heading-opacity", String(heading));
  container.style.setProperty("--stats-heading-y", `${(1 - heading) * 26}px`);
  return heading;
}
