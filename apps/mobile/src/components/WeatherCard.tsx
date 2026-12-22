import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  brandColors,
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

export function WeatherCard({ latitude, longitude, destinationName }: Props) {
  const [forecast, setForecast] = useState<WeatherForecast | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setForecast(null);
    setFailed(false);

    fetch(getOpenMeteoUrl(latitude, longitude))
      .then((res) => {
        if (!res.ok) throw new Error('unavailable');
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

  if (failed || !forecast) {
    return null;
  }

  const meta = decodeWmoWeather(forecast.currentCode);

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>LIVE WEATHER · {destinationName.toUpperCase()}</Text>
          <View style={styles.tempRow}>
            <Text style={styles.temp}>{forecast.currentTemp}°C</Text>
            <Text style={styles.cond}>
              {meta.emoji} {meta.label}
            </Text>
          </View>
          <Text style={styles.tip}>{meta.tip}</Text>
        </View>
        <View style={styles.metrics}>
          <Text style={styles.metricText}>💧 {forecast.humidity}%</Text>
          <Text style={styles.metricText}>💨 {forecast.windKmh} km/h</Text>
        </View>
      </View>

      <View style={styles.daysRow}>
        {forecast.days.map((d, idx) => {
          const dm = decodeWmoWeather(d.code);
          return (
            <View key={d.date} style={styles.dayCol}>
              <Text style={styles.dayLabel}>{formatShortWeekday(d.date, idx)}</Text>
              <Text style={styles.dayEmoji}>{dm.emoji}</Text>
              <Text style={styles.dayHi}>{d.tempMax}°</Text>
              <Text style={styles.dayLo}>{d.tempMin}°</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 16,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: brandColors.border,
    backgroundColor: '#fff',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: brandColors.forest,
    padding: 14,
    gap: 10,
  },
  eyebrow: { fontSize: 10, fontWeight: '800', color: brandColors.amber, letterSpacing: 0.7 },
  tempRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 2 },
  temp: { fontSize: 24, fontWeight: '900', color: '#fff' },
  cond: { fontSize: 12, fontWeight: '700', color: brandColors.sand },
  tip: { fontSize: 11, color: brandColors.sage, marginTop: 3, lineHeight: 15 },
  metrics: { alignItems: 'flex-end', gap: 4 },
  metricText: { fontSize: 11, fontWeight: '700', color: brandColors.sand },
  daysRow: { flexDirection: 'row', backgroundColor: brandColors.sand },
  dayCol: { flex: 1, alignItems: 'center', paddingVertical: 10 },
  dayLabel: { fontSize: 10, fontWeight: '800', color: brandColors.forest },
  dayEmoji: { fontSize: 16, marginVertical: 2 },
  dayHi: { fontSize: 12, fontWeight: '800', color: brandColors.forest },
  dayLo: { fontSize: 10, color: brandColors.inkMuted },
});
