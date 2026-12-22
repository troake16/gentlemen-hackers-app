/**
 * The page itself never scrolls: content scrolls inside this element (see layout.tsx),
 * so window.scrollTo and window.scrollY do nothing useful. Use these instead.
 */
export const APP_SCROLL_ID = "app-scroll";

export const appScroller = () => document.getElementById(APP_SCROLL_ID);

export function scrollAppToTop(behavior: ScrollBehavior = "auto") {
  appScroller()?.scrollTo({ top: 0, behavior });
}
