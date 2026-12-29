"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isActivePath, NAV_ITEMS } from "@/lib/nav";

const tab = "block border-b-2 py-1.5 font-medium whitespace-nowrap transition-colors";
const activeTab = "border-indigo-600 text-indigo-700";
const idleTab = "border-transparent text-slate-700 hover:border-slate-300 hover:text-indigo-700";

/**
 * Abas do menu, com uma barra cinza entre elas e a aba atual sublinhada. No celular ficam numa
 * linha só, que desliza para o lado; a aba atual é trazida para a vista.
 */
export function MainNav() {
  const pathname = usePathname();
  const scroller = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const box = scroller.current;
    const el = current.current;
    if (!box || !el || box.scrollWidth <= box.clientWidth) return;
    // Só a rolagem lateral do menu (scrollIntoView também rolaria a página).
    box.scrollLeft = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav aria-label="Menu principal" className="min-w-0">
      <div ref={scroller} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
        <ul className="flex w-max items-center text-sm">
          {NAV_ITEMS.map((item, i) => {
            const active = isActivePath(pathname, item.href);
            return (
              <li key={item.href} className="flex items-center">
                {i > 0 && <span aria-hidden className="mx-3 h-4 w-px bg-slate-300" data-testid="separador-menu" />}
                <Link
                  ref={active ? current : undefined}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`${tab} ${active ? activeTab : idleTab}`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

/** "Minha conta", sublinhado como as abas quando aberto. */
export function AccountLink() {
  const active = isActivePath(usePathname(), "/conta");
  return (
    <Link
      href="/conta"
      aria-current={active ? "page" : undefined}
      className={`block border-b-2 py-1.5 whitespace-nowrap mx-2 text-sm transition-colors ${active ? `${activeTab} font-medium` : "border-transparent text-slate-600 hover:text-indigo-700"}`}
    >
      Minha conta
    </Link>
  );
}
