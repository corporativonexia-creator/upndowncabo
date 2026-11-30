"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { HeroVideo } from "./hero-video";

/** Desktop presentation shell. Shared storefront controls/data live above this layer. */
export function DesktopStorefront({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let frame = 0;

    const syncCategoryArtwork = () => {
      const grid = root.querySelector<HTMLElement>("#udsCategoryGrid");
      if (!grid) return;
      const images = Array.from(grid.querySelectorAll<HTMLImageElement>(".uds-category-tile > img"));
      const ratios = new Map<number, { count: number; ratio: number }>();

      for (const image of images) {
        if (!image.complete || !image.naturalWidth || !image.naturalHeight) continue;
        const tile = image.parentElement;
        if (!tile || tile.classList.contains("is-media-fallback")) continue;
        const ratio = image.naturalWidth / image.naturalHeight;
        // Group nearly identical aspect ratios, retaining the exact source ratio.
        const key = Math.round(ratio * 100);
        const group = ratios.get(key);
        if (group) group.count += 1;
        else ratios.set(key, { count: 1, ratio });

        // The artwork itself supplies a soft edge extension for exceptional formats.
        // The foreground remains unscaled in aspect ratio and fully visible.
        const source = image.currentSrc || image.src;
        if (source.startsWith("https://") || source.startsWith("http://")) {
          tile.style.setProperty("--uds-category-art", "url(" + JSON.stringify(source) + ")");
        }
      }

      let dominant: { count: number; ratio: number } | undefined;
      for (const group of ratios.values()) {
        if (!dominant || group.count > dominant.count) dominant = group;
      }
      if (dominant) grid.style.setProperty("--uds-category-ratio", String(dominant.ratio));
    };

    const schedule = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = 0;
        syncCategoryArtwork();
      });
    };
    const onImageEvent = (event: Event) => {
      if (!(event.target instanceof HTMLImageElement) || !event.target.closest("#udsCategoryGrid")) return;
      if (event.type === "error") event.target.parentElement?.style.removeProperty("--uds-category-art");
      schedule();
    };
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });
    root.addEventListener("load", onImageEvent, true);
    root.addEventListener("error", onImageEvent, true);
    schedule();
    return () => {
      observer.disconnect();
      root.removeEventListener("load", onImageEvent, true);
      root.removeEventListener("error", onImageEvent, true);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={rootRef} className="uds-device-ux uds-device-ux--desktop" data-storefront-ux="desktop">
      <style>{`
        html,body{margin:0!important;padding:0!important}
        .uds-device-ux--desktop{margin:0!important;padding:0!important}
        .uds-device-ux--desktop .uds-announcement{display:none!important}
        .uds-device-ux--desktop #updown-store{margin:0!important;padding:0!important}
        /* Uniform desktop category cards: every category occupies exactly one
           cell. Use the dominant natural artwork aspect ratio on desktop,
           with the previous ratio only as a loading fallback. */
        @media (min-width:1024px){
          .uds-device-ux--desktop #updown-store.uds-ux-v3 #udsCategoryGrid{
            display:grid!important;
            grid-template-columns:repeat(4,minmax(0,1fr))!important;
            grid-auto-flow:row!important;
            grid-auto-rows:auto!important;
            align-items:start!important;
          }
          .uds-device-ux--desktop #updown-store.uds-ux-v3 #udsCategoryGrid > .uds-category-tile:nth-child(n){
            box-sizing:border-box!important;
            grid-column:auto / span 1!important;
            grid-row:auto / span 1!important;
            width:100%!important;
            min-width:0!important;
            max-width:100%!important;
            height:auto!important;
            min-height:0!important;
            max-height:none!important;
            align-self:start!important;
            justify-self:stretch!important;
            aspect-ratio:var(--uds-category-ratio, 199 / 124)!important;
          }
          .uds-device-ux--desktop #updown-store.uds-ux-v3 #udsCategoryGrid > .uds-category-tile img{
            /* Preserve the full artwork, including the logo at the upper edge. */
            object-fit:contain!important;
            object-position:center!important;
            background:transparent!important;
          }
          .uds-device-ux--desktop #updown-store.uds-ux-v3 #udsCategoryGrid > .uds-category-tile:not(.is-media-fallback)::before{
            content:"";
            position:absolute;
            inset:-18px;
            background-image:var(--uds-category-art, none);
            background-size:cover;
            background-position:center;
            filter:blur(16px);
            pointer-events:none;
          }
          .uds-device-ux--desktop #updown-store.uds-ux-v3 #udsCategoryGrid > .uds-category-tile:hover img{
            transform:none!important;
          }
        }
        .uds-device-ux--desktop #updown-store .uds-header{
          position:fixed!important;
          top:0!important;
          left:0!important;
          right:0!important;
          margin:0!important;
          transform:none!important;
          translate:none!important;
          z-index:2147483000!important;
        }
      `}</style>
      {children}
      <HeroVideo />
    </div>
  );
}
