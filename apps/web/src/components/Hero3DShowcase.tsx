'use client';

import React from 'react';
import Link from 'next/link';

interface MonumentItem {
  slug: string;
  name: string;
  city: string;
  image: string;
}

const MONUMENTS: MonumentItem[] = [
  {
    slug: 'agra',
    name: 'Taj Mahal',
    city: 'Agra, UP',
    image: '/images/dest-agra.jpg',
  },
  {
    slug: 'konark',
    name: 'Konark Sun Temple',
    city: 'Odisha',
    image: '/images/dest-konark.jpg',
  },
  {
    slug: 'kolkata',
    name: 'Victoria Memorial',
    city: 'Kolkata, WB',
    image: '/images/attr-victoria-memorial.jpg',
  },
  {
    slug: 'lucknow',
    name: 'Bara Imambara',
    city: 'Lucknow, UP',
    image: '/images/dest-lucknow.jpg',
  },
  {
    slug: 'varanasi',
    name: 'Varanasi Ghats',
    city: 'Kashi, UP',
    image: '/images/dest-varanasi.jpg',
  },
  {
    slug: 'ayodhya',
    name: 'Saryu Ghats & Mandir',
    city: 'Ayodhya, UP',
    image: '/images/dest-ayodhya.jpg',
  },
  {
    slug: 'bhubaneswar',
    name: 'Lingaraj Temples',
    city: 'Bhubaneswar, OD',
    image: '/images/dest-bhubaneswar.jpg',
  },
  {
    slug: 'puri',
    name: 'Jagannath Coast',
    city: 'Puri, OD',
    image: '/images/dest-puri.jpg',
  },
  {
    slug: 'rishikesh',
    name: 'Lakshman Jhula',
    city: 'Rishikesh, UK',
    image: '/images/dest-rishikesh.jpg',
  },
  {
    slug: 'haridwar',
    name: 'Har Ki Pauri',
    city: 'Haridwar, UK',
    image: '/images/dest-haridwar.jpg',
  },
];

export function Hero3DShowcase() {
  // Duplicate once for a seamless infinite loop (-50% translation)
  const loopItems = [...MONUMENTS, ...MONUMENTS];

  return (
    <div
      className="relative mt-12 w-full overflow-hidden py-5"
      aria-label="3D monument showcase marquee"
      style={{
        perspective: '1300px',
        maskImage: 'linear-gradient(to right, transparent, black 7%, black 93%, transparent)',
        WebkitMaskImage: 'linear-gradient(to right, transparent, black 7%, black 93%, transparent)',
      }}
    >
      <div
        className="flex w-max items-center gap-5 animate-marquee-3d hover:[animation-play-state:paused]"
        style={{ transformStyle: 'preserve-3d' }}
      >
        {loopItems.map((item, idx) => (
          <Link
            key={`${item.slug}-${idx}`}
            href={`/destinations/${item.slug}`}
            className="monument-3d-card group relative block h-[210px] w-[170px] shrink-0 overflow-hidden rounded-2xl border border-white/25 bg-forest-dark shadow-[0_24px_45px_-12px_rgba(0,0,0,0.65)] sm:h-[235px] sm:w-[195px]"
          >
            <img
              src={item.image}
              alt={`${item.name} — ${item.city}`}
              loading="eager"
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-white/10" />
            <div className="absolute bottom-3 left-3 right-3 text-white">
              <p className="font-display text-sm font-bold leading-snug drop-shadow">
                {item.name}
              </p>
              <p className="text-[10px] font-medium tracking-wide text-amber/95">
                {item.city}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
