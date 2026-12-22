'use client';

import React, { useEffect, useState } from 'react';
import { CloudSun, Droplets, Wind } from 'lucide-react';
import {
  decodeWmoWeather,
  formatShortWeekday,
  getOpenMeteoUrl,
  parseOpenMeteoResponse,
  type WeatherForecast,
} from '@tripnest/shared';

interface Props {
  latitude: number;
  longitude: number;
  destinationName: string;
}

export function WeatherWidget({ latitude, longitude, destinationName }: Props) {
  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setForecast(null);
    setFailed(false);

    fetch(getOpenMeteoUrl(latitude, longitude))
      .then((res) => {
        if (!res.ok) throw new Error('Weather unavailable');
        return res.json();
      })
      .then((json) => {
        if (!active) return;
        const parsed = parseOpenMeteoResponse(json);
        if (!parsed) {
          setFailed(true);
          return;
        }
        setForecast(parsed);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
    };
  }, [latitude, longitude]);

  if (failed) {
    return (
      <div className="rounded-2xl border border-line bg-white p-5 text-xs text-ink-muted">
        <p className="font-bold text-forest">Live Weather Unavailable</p>
        <p className="mt-1">
          Check the seasonal weather guide below to plan your trip to {destinationName}.
        </p>
      </div>
    );
  }

  if (!forecast) {
    return (
      <div className="animate-pulse rounded-2xl border border-line bg-white p-5">
        <div className="h-4 w-36 rounded bg-sage" />
        <div className="mt-3 h-10 w-24 rounded bg-sage/70" />
        <div className="mt-4 grid grid-cols-5 gap-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-sage/50" />
          ))}
        </div>
      </div>
    );
  }

  const currentMeta = decodeWmoWeather(forecast.currentCode);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-forest to-forest-light p-5 text-white">
        <div>
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber">
            <CloudSun className="h-3.5 w-3.5" />
            Live 5-Day Forecast · {destinationName}
          </p>
          <div className="mt-1.5 flex items-baseline gap-2.5">
            <span className="text-3xl font-extrabold">{forecast.currentTemp}°C</span>
            <span className="text-sm font-semibold text-sand">
              {currentMeta.emoji} {currentMeta.label}
            </span>
          </div>
          <p className="mt-1 max-w-md text-xs text-sand/85">{currentMeta.tip}</p>
        </div>

        <div className="flex items-center gap-4 text-xs text-sand/90">
          <div className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2">
            <Droplets className="h-3.5 w-3.5 text-amber" />
            <span>{forecast.humidity}%</span>
          </div>
          <div className="flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2">
            <Wind className="h-3.5 w-3.5 text-amber" />
            <span>{forecast.windKmh} km/h</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-5 divide-x divide-line bg-sand/30">
        {forecast.days.map((day, idx) => {
          const meta = decodeWmoWeather(day.code);
          return (
            <div key={day.date} className="px-2 py-3 text-center">
              <p className="text-[11px] font-bold text-forest">
                {formatShortWeekday(day.date, idx)}
              </p>
              <p className="my-1 text-lg" title={meta.label}>
                {meta.emoji}
              </p>
              <p className="text-xs font-extrabold text-forest">{day.tempMax}°</p>
              <p className="text-[10px] text-ink-muted">{day.tempMin}°</p>
              {day.precipProb >= 15 && (
                <p className="mt-0.5 text-[10px] font-semibold text-sky-700">
                  {day.precipProb}% rain
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div className="border-t border-line/60 px-4 py-1.5 text-right text-[10px] text-ink-muted">
        Live data via Open-Meteo (free public forecast)
      </div>
    </div>
  );
}
