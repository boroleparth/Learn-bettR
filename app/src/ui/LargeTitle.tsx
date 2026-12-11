import { useEffect, useRef, useState } from "react";

/**
 * iOS large title: a big title at the top of the page that, once scrolled past,
 * is replaced by a small centred title in a translucent bar pinned to the top.
 */
export function LargeTitle({ title }: { title: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    const el = ref.current;
    const page = el?.closest(".page");
    if (!el || !page) return;
    const onScroll = () => setCollapsed(page.scrollTop > el.offsetTop + el.offsetHeight - 8);
    page.addEventListener("scroll", onScroll, { passive: true });
    return () => page.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <>
      <div className={collapsed ? "navbar on" : "navbar"} aria-hidden={!collapsed}>
        <span className="navbar-title">{title}</span>
      </div>
      <h1 className="page-title" ref={ref}>
        {title}
      </h1>
    </>
  );
}
