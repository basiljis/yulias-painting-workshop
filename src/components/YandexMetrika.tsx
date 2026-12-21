import { useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { canTrack, onConsentChange } from "@/lib/consent";

export const metrikaHeadScript = `
(function(w,d){
  var id=115239540, active=false, loaded=false;
  w.addEventListener('workshop-metrika',function(e){
    var state=e.detail;
    if(!state.enabled){if(active&&w.ym){w.ym(id,'destruct');active=false;}return;}
    if(!w.ym){w.ym=function(){(w.ym.a=w.ym.a||[]).push(arguments)};w.ym.l=Date.now();}
    if(!loaded){var s=d.createElement('script');s.src='https://mc.yandex.ru/metrika/tag.js?id='+id;s.async=true;d.head.appendChild(s);loaded=true;}
    if(!active){w.ym(id,'init',{ssr:true,defer:true,webvisor:false,clickmap:true,accurateTrackBounce:true,trackLinks:true});active=true;}
    w.ym(id,'hit',state.url,{referrer:state.referrer});
  });
})(window,document);`;

/** Only explicit analytics consent enables this counter. Never send account tokens or payment links. */
export function YandexMetrika() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  useEffect(() => {
    let alive = true;
    const sync = async () => {
      const enabled = await canTrack("analytics");
      if (!alive) return;
      const privatePage = /^\/(auth|reset-password|account|admin|pay)(\/|$)/.test(pathname);
      window.dispatchEvent(new CustomEvent("workshop-metrika", { detail: {
        enabled: enabled && !privatePage,
        url: `${window.location.origin}${pathname}`,
        referrer: document.referrer.split("?")[0]?.split("#")[0] ?? "",
      } }));
    };
    void sync();
    const stop = onConsentChange(() => void sync());
    return () => { alive = false; stop(); };
  }, [pathname]);
  return null;
}