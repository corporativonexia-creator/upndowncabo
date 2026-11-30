"use client";

import type { ReactNode } from "react";
import { HeroVideo } from "./hero-video";

/** Desktop presentation shell. Shared storefront controls/data live above this layer. */
export function DesktopStorefront({ children }: { children: ReactNode }) {
  return (
    <div className="uds-device-ux uds-device-ux--desktop" data-storefront-ux="desktop">
      <style>{`
        html,body{margin:0!important;padding:0!important}
        .uds-device-ux--desktop{margin:0!important;padding:0!important}
        .uds-device-ux--desktop .uds-announcement{display:none!important}
        .uds-device-ux--desktop #updown-store{margin:0!important;padding:0!important}
        /* Uniform desktop category cards: every category occupies exactly one
           cell, including the legacy double-width last tile. Keep existing
           desktop proportions and leave the mobile/tablet rules untouched. */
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
            aspect-ratio:199 / 124!important;
          }
          .uds-device-ux--desktop #updown-store.uds-ux-v3 #udsCategoryGrid > .uds-category-tile img{
            /* Preserve the full artwork, including the logo at the upper edge. */
            object-fit:contain!important;
            object-position:center!important;
            background:#f5f6f7;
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
