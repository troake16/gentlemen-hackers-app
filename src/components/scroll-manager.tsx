"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { appScroller, scrollAppToTop } from "@/lib/app-scroll";

const isTyping = () => !!document.activeElement?.matches("input, textarea, select");

/** Scrolls to `top`. If the page is still loading and too short, follows it as it grows. Returns a cancel function. */
function restoreScroll(el: HTMLElement, top: number): () => void {
  el.scrollTop = top;
  if (el.scrollTop >= top - 1) return () => {};
  // Give up after two seconds, or as soon as the person scrolls.
  const stop = () => {
    observer.disconnect();
    clearTimeout(timer);
    el.removeEventListener("touchstart", stop);
    el.removeEventListener("wheel", stop);
  };
  const observer = new ResizeObserver(() => {
    el.scrollTop = top;
    if (el.scrollTop >= top - 1) stop();
  });
  const timer = setTimeout(stop, 2000);
  if (el.firstElementChild) observer.observe(el.firstElementChild);
  el.addEventListener("touchstart", stop, { passive: true });
  el.addEventListener("wheel", stop, { passive: true });
  return stop;
}

/**
 * Does for the app's scroll area what the browser only does for the page itself:
 * new pages open at the top, and going back returns to where you were.
 */
export function ScrollManager() {
  const pathname = usePathname();
  const shown = useRef(pathname);
  const goingBack = useRef(false);
  const positions = useRef(new Map<string, number>());
  const cancelRestore = useRef(() => {});

  useEffect(() => {
    const el = appScroller();
    if (!el) return;
    const onScroll = () => positions.current.set(shown.current, el.scrollTop);
    // Next.js may render the page before or after this runs, so whichever comes second restores.
    const onPopState = () => {
      if (window.location.pathname !== shown.current) {
        goingBack.current = true;
        return;
      }
      cancelRestore.current();
      cancelRestore.current = restoreScroll(el, positions.current.get(shown.current) ?? 0);
    };
    // To show a focused field above the keyboard, iOS can push the whole page up
    // and leave it there after the keyboard closes. Put it back.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onFocusOut = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!isTyping() && window.scrollY !== 0) window.scrollTo(0, 0);
      }, 100);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPopState);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      clearTimeout(timer);
      cancelRestore.current();
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPopState);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

  useLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    cancelRestore.current();
    const el = appScroller();
    if (goingBack.current && el) cancelRestore.current = restoreScroll(el, positions.current.get(pathname) ?? 0);
    else scrollAppToTop();
    goingBack.current = false;
  }, [pathname]);

  return null;
}
