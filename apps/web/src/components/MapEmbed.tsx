import React from 'react';
import { ExternalLink, Navigation } from 'lucide-react';
import { getGoogleMapsDirectionsUrl, getOpenStreetMapUrl } from '@tripnest/shared';

interface Props {
  latitude: number;
  longitude: number;
  title: string;
}

export function MapEmbed({ latitude, longitude, title }: Props) {
  const delta = 0.08;
  const bbox = [
    longitude - delta,
    latitude - delta,
    longitude + delta,
    latitude + delta,
  ].join('%2C');

  const embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude}%2C${longitude}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <div className="relative aspect-[16/9] w-full bg-sage">
        <iframe
          title={`Map of ${title}`}
          src={embedUrl}
          className="h-full w-full border-0"
          loading="lazy"
        />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-sand/50 px-4 py-3 text-xs">
        <div className="text-ink-muted">
          <span className="font-semibold text-forest">{title}</span> ·{' '}
          {latitude.toFixed(4)}°N, {longitude.toFixed(4)}°E · Map © OpenStreetMap contributors
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={getOpenStreetMapUrl(latitude, longitude)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 font-semibold text-forest hover:bg-sage"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            OpenStreetMap
          </a>
          <a
            href={getGoogleMapsDirectionsUrl(latitude, longitude, title)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-forest px-2.5 py-1.5 font-semibold text-white hover:bg-forest-light"
          >
            <Navigation className="h-3.5 w-3.5" />
            Get Directions
          </a>
        </div>
      </div>
    </div>
  );
}
