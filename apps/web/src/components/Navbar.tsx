'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Compass, Menu, ShieldCheck, User, X } from 'lucide-react';
import { useApp } from './AppProvider';
import { ThemeToggle } from './ThemeToggle';

const NAV_LINKS = [
  { href: '/destinations', label: 'Discover' },
  { href: '/map', label: 'Map' },
  { href: '/compare', label: 'Compare' },
  { href: '/guides', label: 'Guides' },
  { href: '/community', label: 'Vlogs & Reviews' },
  { href: '/planner', label: 'Planner' },
  { href: '/trips', label: 'Saved' },
];

export function Navbar() {
  const pathname = usePathname();
  const { user, savedTrips, favouriteSlugs } = useApp();
  const [open, setOpen] = useState(false);

  const savedBadge = (user ? savedTrips.length : 0) + favouriteSlugs.length;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest text-sand shadow-sm transition group-hover:bg-forest-light">
            <Compass className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight text-forest">
              TRIPNEST
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-[0.14em] text-ink-muted">
              Discover · Plan · Explore
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-sage text-forest font-semibold'
                    : 'text-ink-muted hover:bg-sand hover:text-forest'
                }`}
              >
                {link.label}
                {link.href === '/trips' && savedBadge > 0 && (
                  <span className="ml-1.5 rounded-full bg-forest px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {savedBadge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <ThemeToggle />
          <Link
            href="/auth"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium text-ink transition hover:border-forest/40 hover:bg-sage/60"
          >
            {user?.isAdmin ? (
              <ShieldCheck className="h-4 w-4 text-forest" />
            ) : (
              <User className="h-4 w-4 text-forest" />
            )}
            <span>{user ? user.fullName.split(' ')[0] : 'Sign In'}</span>
          </Link>
          <Link
            href="/planner"
            className="rounded-lg bg-forest px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-forest-light"
          >
            Plan a Trip
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded-lg border border-line p-2 text-forest md:hidden"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-line bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                  pathname === link.href ? 'bg-sage text-forest font-semibold' : 'text-ink'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 flex items-center gap-2">
              <ThemeToggle showLabel />
              <Link
                href="/auth"
                onClick={() => setOpen(false)}
                className="flex-1 rounded-lg border border-line px-3 py-2 text-center text-sm font-medium text-forest"
              >
                {user ? `Account (${user.fullName})` : 'Sign In / Profile'}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
