"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";

const serviceLinks = [
  { label: "Tax planning & preparation", href: "/how-it-works" },
  { label: "Accounting & bookkeeping", href: "/accounting-bookkeeping" },
  { label: "Business memberships", href: "/pricing#business-memberships" },
];
const navItems = [
  { label: "Samples", href: "/example-plans" },
  { label: "Insights", href: "/insights" },
  { label: "About", href: "/about" },
  { label: "Pricing", href: "/pricing" },
  { label: "FAQ", href: "/faq" },
];

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const serviceMenu = useRef<HTMLDivElement>(null);
  const serviceButton = useRef<HTMLButtonElement>(null);
  const mobileButton = useRef<HTMLButtonElement>(null);

  function closeNavigation() {
    setServicesOpen(false);
    setIsOpen(false);
  }

  useEffect(() => {
    if (!servicesOpen && !isOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (servicesOpen) {
        setServicesOpen(false);
        serviceButton.current?.focus();
      } else {
        setIsOpen(false);
        mobileButton.current?.focus();
      }
    }
    function closeOnOutside(event: PointerEvent) {
      if (event.target instanceof Node && !serviceMenu.current?.contains(event.target)) {
        setServicesOpen(false);
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutside);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutside);
    };
  }, [servicesOpen, isOpen]);

  return (
    <header className="relative z-20 border-b border-white/10 bg-[#10243b] text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 px-6 py-5">
        <Link href="/" onClick={closeNavigation}>
          <Image src="/unity-tax-logo.PNG" alt="Unity Tax Planning" width={1664} height={928} className="h-16 w-auto object-contain sm:h-20" />
        </Link>
        <button ref={mobileButton} type="button" aria-controls="site-navigation" aria-expanded={isOpen}
          className="rounded-md border border-white/30 px-4 py-2 text-sm font-semibold lg:hidden"
          onClick={() => { setIsOpen(!isOpen); setServicesOpen(false); }}>
          {isOpen ? "Close menu" : "Menu"}
        </button>
        <nav id="site-navigation" aria-label="Main navigation"
          className={`${isOpen ? "flex" : "hidden"} mt-4 w-full flex-col gap-4 border-t border-white/15 pt-5 text-sm font-semibold text-slate-200 lg:mt-0 lg:flex lg:w-auto lg:flex-row lg:items-center lg:gap-5 lg:border-0 lg:pt-0`}>
          <div ref={serviceMenu} className="relative" onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setServicesOpen(false);
          }}>
            <button ref={serviceButton} type="button" aria-expanded={servicesOpen} aria-controls="services-links"
              onClick={() => setServicesOpen(!servicesOpen)} className="flex items-center gap-2 hover:text-white">
              Services <span aria-hidden="true" className={`h-2 w-2 border-r border-b ${servicesOpen ? "-rotate-[135deg]" : "rotate-45 -translate-y-0.5"}`} />
            </button>
            <div id="services-links" hidden={!servicesOpen}
              className="mt-3 min-w-56 rounded-md border border-[#ded7ca] bg-[#f8f5ef] py-2 text-[#10243b] shadow-md lg:absolute lg:left-0">
              {serviceLinks.map((item) => (
                <Link key={item.href} href={item.href} onClick={closeNavigation} className="block px-4 py-2.5 hover:bg-[#eae3d6]">
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
          {navItems.map((item) => (
            <Link key={item.href} href={item.href} onClick={closeNavigation} className="hover:text-white">{item.label}</Link>
          ))}
          <a href="/portal" onClick={closeNavigation} className="rounded-full border border-[#d6bc87]/60 px-4 py-2.5 text-center hover:bg-white/10">Client Login</a>
          <Link href="/tax-opportunity-scan" onClick={closeNavigation} className="rounded-full bg-[#d6bc87] px-5 py-3 text-center font-bold text-[#10243b] hover:bg-[#e8d3aa]">Start My Assessment</Link>
        </nav>
      </div>
    </header>
  );
}
