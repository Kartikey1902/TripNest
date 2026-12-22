import React from 'react';
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  brandColors,
  formatINR,
  formatTripAsShareText,
  type Destination,
} from '@tripnest/shared';
import { useMobileApp } from '../context/MobileAppContext';

interface Props {
  onOpenDestination: (dest: Destination) => void;
  onGoToAuth?: () => void;
}

export function TripsScreen({ onOpenDestination, onGoToAuth }: Props) {
  const { savedTrips, deleteTrip, destinations, favouriteSlugs, user } = useMobileApp();
  const favDests = destinations.filter((d) => favouriteSlugs.includes(d.slug));

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Saved Trips &amp; Favourites</Text>
        <Text style={styles.subtitle}>
          {user
            ? `${savedTrips.length} saved itineraries · ${favDests.length} bookmarked places`
            : `Sign in to view saved itineraries · ${favDests.length} bookmarked places`}
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Saved Itineraries</Text>
        {!user ? (
          <View style={styles.lockBox}>
            <Text style={styles.lockBadge}>🔒 LOGIN REQUIRED</Text>
            <Text style={styles.lockTitle}>Sign in to view saved itineraries</Text>
            <Text style={styles.lockSub}>
              Your trip plans are private. Please log in to check, share, or sync your saved
              itineraries across web and Android.
            </Text>
            <Pressable style={styles.lockBtn} onPress={() => onGoToAuth?.()}>
              <Text style={styles.lockBtnText}>Sign In / Create Account →</Text>
            </Pressable>
          </View>
        ) : savedTrips.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No trips saved yet. Use the Planner tab to create one!</Text>
          </View>
        ) : (
          savedTrips.map((trip) => (
            <View key={trip.id} style={styles.tripCard}>
              <Text style={styles.statePill}>{trip.stateName}</Text>
              <Text style={styles.tripTitle}>{trip.tripName}</Text>
              <Text style={styles.tripMeta}>
                {trip.startLocation} → {trip.destinationName} · {trip.durationDays}d · {trip.travellerCount} pax
              </Text>
              <Text style={styles.tripCost}>Estimated: {formatINR(trip.estimatedTotal)}</Text>
              <View style={styles.btnRow}>
                <Pressable
                  style={styles.shareBtn}
                  onPress={() =>
                    void Share.share({ message: formatTripAsShareText(trip), title: trip.tripName })
                  }
                >
                  <Text style={styles.shareBtnText}>Share</Text>
                </Pressable>
                <Pressable style={styles.delBtn} onPress={() => void deleteTrip(trip.id)}>
                  <Text style={styles.delBtnText}>Delete</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Favourite Destinations</Text>
        {favDests.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>Tap the heart icon on any destination to save it here.</Text>
          </View>
        ) : (
          favDests.map((d) => (
            <Pressable key={d.id} style={styles.favRow} onPress={() => onOpenDestination(d)}>
              <View>
                <Text style={styles.favName}>{d.name}</Text>
                <Text style={styles.favSub}>
                  {d.stateName} · {formatINR(d.budgetMin)}+
                </Text>
              </View>
              <Text style={styles.arrow}>→</Text>
            </Pressable>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf9f6' },
  content: { paddingBottom: 32 },
  header: { backgroundColor: brandColors.forest, padding: 18 },
  title: { color: '#fff', fontSize: 22, fontWeight: '900' },
  subtitle: { color: brandColors.sand, fontSize: 12, marginTop: 3 },
  section: { padding: 16, paddingBottom: 0 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: brandColors.forest, marginBottom: 10 },
  emptyBox: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  emptyText: { fontSize: 13, color: brandColors.inkMuted, textAlign: 'center' },
  tripCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: brandColors.border,
    marginBottom: 12,
  },
  statePill: {
    alignSelf: 'flex-start',
    fontSize: 10,
    fontWeight: '700',
    color: brandColors.forest,
    backgroundColor: brandColors.sage,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden',
  },
  tripTitle: { fontSize: 16, fontWeight: '800', color: brandColors.forest, marginTop: 6 },
  tripMeta: { fontSize: 12, color: brandColors.inkMuted, marginTop: 2 },
  tripCost: { fontSize: 13, fontWeight: '800', color: brandColors.forest, marginTop: 6 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  shareBtn: {
    flex: 1,
    backgroundColor: brandColors.forest,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  shareBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  delBtn: {
    borderWidth: 1,
    borderColor: '#e2b9b2',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
    alignItems: 'center',
  },
  delBtnText: { color: brandColors.danger, fontWeight: '700', fontSize: 13 },
  favRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: brandColors.border,
    marginBottom: 8,
  },
  favName: { fontSize: 15, fontWeight: '800', color: brandColors.forest },
  favSub: { fontSize: 12, color: brandColors.inkMuted, marginTop: 2 },
  arrow: { fontSize: 16, fontWeight: '800', color: brandColors.forest },
  lockBox: {
    backgroundColor: brandColors.forest,
    borderRadius: 18,
    padding: 18,
  },
  lockBadge: { color: brandColors.amber, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  lockTitle: { color: '#fff', fontSize: 18, fontWeight: '900', marginTop: 6 },
  lockSub: { color: brandColors.sand, fontSize: 12, lineHeight: 18, marginTop: 4 },
  lockBtn: {
    marginTop: 14,
    backgroundColor: brandColors.amber,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  lockBtnText: { color: brandColors.forestDark, fontWeight: '900', fontSize: 13 },
});
