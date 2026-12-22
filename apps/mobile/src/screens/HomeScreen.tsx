import React, { useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CIRCUIT_TEMPLATES,
  MONTH_FULL_LABELS,
  MONTH_LABELS,
  SEED_STATES,
  brandColors,
  formatINR,
  getDestinationsForMonth,
  type Destination,
} from '@tripnest/shared';
import { useMobileApp } from '../context/MobileAppContext';
import { resolveDestinationImage } from '../lib/images';

interface Props {
  onOpenDestination: (dest: Destination) => void;
  onExploreState: (stateCode: string, query?: string) => void;
  onOpenPlanner: (destSlug?: string) => void;
  onOpenCommunity?: () => void;
}

export function HomeScreen({ onOpenDestination, onExploreState, onOpenPlanner, onOpenCommunity }: Props) {
  const { destinations } = useMobileApp();
  const [query, setQuery] = useState('');
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);

  const featured = destinations.filter((d) => d.isFeatured).slice(0, 6);
  const hiddenGems = destinations.filter((d) => d.isHiddenGem).slice(0, 4);
  const monthPicks = getDestinationsForMonth(destinations, month).slice(0, 4);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Hero Banner */}
      <View style={styles.hero}>
        <Image
          source={resolveDestinationImage('/images/hero-eastern-india.jpg')}
          style={styles.heroImage}
        />
        <View style={styles.heroOverlay} />
        <View style={styles.heroInner}>
          <Text style={styles.brandBadge}>EAST &amp; NORTH INDIA</Text>
          <Text style={styles.heroTitle}>TRIPNEST</Text>
          <Text style={styles.heroSub}>
            Discover popular spots &amp; hidden gems, estimate trip budgets, and plan day-wise itineraries.
          </Text>

          <View style={styles.searchRow}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search Darjeeling, Dawki, Puri..."
              placeholderTextColor={brandColors.inkMuted}
              style={styles.searchInput}
              returnKeyType="search"
              onSubmitEditing={() => onExploreState('', query)}
            />
            <Pressable style={styles.searchBtn} onPress={() => onExploreState('', query)}>
              <Text style={styles.searchBtnText}>Go</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* States Horizontal Strip */}
      <View style={styles.section}>
        <Text style={styles.kicker}>EXPLORE BY STATE</Text>
        <Text style={styles.sectionTitle}>{SEED_STATES.length} Launch Regions</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontal}>
          {SEED_STATES.map((st) => (
            <Pressable
              key={st.stateCode}
              style={styles.stateCard}
              onPress={() => onExploreState(st.stateCode)}
            >
              <Image source={resolveDestinationImage(st.heroImage)} style={styles.stateImage} />
              <View style={styles.stateOverlay} />
              <Text style={styles.stateName}>{st.stateName}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Featured */}
      <View style={styles.section}>
        <View style={styles.rowBetween}>
          <View>
            <Text style={styles.kicker}>CURATED PICKS</Text>
            <Text style={styles.sectionTitle}>Featured Destinations</Text>
          </View>
          <Pressable onPress={() => onOpenPlanner()}>
            <Text style={styles.linkText}>Plan Trip →</Text>
          </Pressable>
        </View>

        {featured.map((dest) => (
          <Pressable
            key={dest.id}
            style={styles.destCard}
            onPress={() => onOpenDestination(dest)}
          >
            <Image source={resolveDestinationImage(dest.coverImage)} style={styles.destImage} />
            <View style={styles.destBody}>
              <View style={styles.badgeRow}>
                <Text style={styles.statePill}>{dest.stateName}</Text>
                {dest.isHiddenGem && <Text style={styles.gemPill}>Hidden Gem</Text>}
              </View>
              <Text style={styles.destTitle}>{dest.name}</Text>
              <Text style={styles.destTagline} numberOfLines={2}>
                {dest.tagline}
              </Text>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>{formatINR(dest.budgetMin)}+ est.</Text>
                <Text style={styles.metaDot}>·</Text>
                <Text style={styles.metaText}>
                  {dest.recommendedDaysMin}–{dest.recommendedDaysMax} days
                </Text>
              </View>
            </View>
          </Pressable>
        ))}
      </View>

      {/* Best Places This Month */}
      <View style={styles.section}>
        <Text style={styles.kicker}>WHERE TO GO IN {MONTH_FULL_LABELS[month - 1].toUpperCase()}</Text>
        <Text style={styles.sectionTitle}>Seasonal Picks</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontal}>
          {MONTH_LABELS.map((lbl, idx) => {
            const m = idx + 1;
            const active = m === month;
            return (
              <Pressable
                key={lbl}
                onPress={() => setMonth(m)}
                style={[styles.monthChip, active && styles.monthChipActive]}
              >
                <Text style={[styles.monthText, active && { color: '#fff' }]}>{lbl}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.horizontal, { marginTop: 10 }]}>
          {monthPicks.map((dest) => (
            <Pressable key={dest.id} style={styles.gemCard} onPress={() => onOpenDestination(dest)}>
              <Image source={resolveDestinationImage(dest.coverImage)} style={styles.gemImage} />
              <View style={styles.gemBody}>
                <Text style={styles.gemTitle}>{dest.name}</Text>
                <Text style={styles.gemState}>{dest.stateName}</Text>
                <Text style={styles.gemPrice}>{formatINR(dest.budgetMin)}+</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Iconic Circuit Templates */}
      <View style={styles.section}>
        <Text style={styles.kicker}>ONE-TAP LOOPS</Text>
        <Text style={styles.sectionTitle}>Circuit Templates</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontal}>
          {CIRCUIT_TEMPLATES.map((c) => (
            <Pressable
              key={c.id}
              style={styles.circuitCard}
              onPress={() => onOpenPlanner(c.primarySlug)}
            >
              <Image source={resolveDestinationImage(c.coverImage)} style={styles.gemImage} />
              <View style={styles.gemBody}>
                <Text style={styles.gemTitle} numberOfLines={1}>{c.title}</Text>
                <Text style={styles.gemState} numberOfLines={1}>{c.stops.join(' → ')}</Text>
                <Text style={styles.gemPrice}>~{formatINR(c.estimatedBudget)} ({c.travellerCount} pax)</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Hidden Gems */}
      <View style={styles.section}>
        <Text style={styles.kicker}>OFF THE BEATEN PATH</Text>
        <Text style={styles.sectionTitle}>Hidden Gems</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontal}>
          {hiddenGems.map((dest) => (
            <Pressable
              key={dest.id}
              style={styles.gemCard}
              onPress={() => onOpenDestination(dest)}
            >
              <Image source={resolveDestinationImage(dest.coverImage)} style={styles.gemImage} />
              <View style={styles.gemBody}>
                <Text style={styles.gemTitle}>{dest.name}</Text>
                <Text style={styles.gemState}>{dest.stateName}</Text>
                <Text style={styles.gemPrice}>{formatINR(dest.budgetMin)}+</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {/* Community Feedback & Vlogs Banner */}
      <View style={styles.section}>
        <Pressable style={styles.communityBanner} onPress={() => onOpenCommunity?.()}>
          <View style={{ flex: 1 }}>
            <Text style={styles.communityKicker}>COMMUNITY STORIES</Text>
            <Text style={styles.communityTitle}>Feedback &amp; Travel Vlogs</Text>
            <Text style={styles.communitySub}>
              Read real traveller reviews &amp; watch short destination vlogs.
            </Text>
          </View>
          <Text style={styles.communityArrow}>→</Text>
        </Pressable>
      </View>

      <View style={styles.noticeBox}>
        <Text style={styles.noticeText}>
          Indicative Estimates Notice: TripNest is a discovery and planning app first. Always verify
          live hotel availability, ticket prices, and permit requirements with official sources.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf9f6' },
  content: { paddingBottom: 28 },
  hero: { height: 270, position: 'relative', backgroundColor: brandColors.forestDark },
  heroImage: { position: 'absolute', width: '100%', height: '100%', opacity: 0.65 },
  heroOverlay: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(12, 41, 35, 0.58)',
  },
  heroInner: { flex: 1, justifyContent: 'flex-end', padding: 20 },
  brandBadge: {
    alignSelf: 'flex-start',
    backgroundColor: brandColors.amber,
    color: brandColors.forestDark,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 99,
    overflow: 'hidden',
    letterSpacing: 1,
  },
  heroTitle: { fontSize: 34, fontWeight: '900', color: '#fff', marginTop: 8, letterSpacing: 1 },
  heroSub: { fontSize: 13, color: brandColors.sand, marginTop: 4, lineHeight: 19 },
  searchRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  searchInput: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: brandColors.ink,
  },
  searchBtn: {
    backgroundColor: brandColors.forest,
    borderRadius: 12,
    paddingHorizontal: 18,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: brandColors.amber,
  },
  searchBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  section: { paddingHorizontal: 16, marginTop: 22 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  kicker: { fontSize: 10, fontWeight: '800', color: brandColors.amber, letterSpacing: 1.2 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: brandColors.forest, marginTop: 2, marginBottom: 12 },
  linkText: { fontSize: 13, fontWeight: '700', color: brandColors.forest, marginBottom: 12 },
  horizontal: { flexDirection: 'row' },
  stateCard: {
    width: 132,
    height: 110,
    borderRadius: 16,
    overflow: 'hidden',
    marginRight: 10,
    justifyContent: 'flex-end',
    padding: 10,
    backgroundColor: brandColors.forestDark,
  },
  stateImage: { position: 'absolute', width: '100%', height: '100%' },
  stateOverlay: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(0,0,0,0.38)',
  },
  stateName: { color: '#fff', fontSize: 14, fontWeight: '800' },
  destCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: brandColors.border,
    marginBottom: 12,
    flexDirection: 'row',
  },
  destImage: { width: 112, height: '100%', minHeight: 112 },
  destBody: { flex: 1, padding: 12, justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  statePill: {
    fontSize: 10,
    fontWeight: '700',
    color: brandColors.forest,
    backgroundColor: brandColors.sage,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden',
  },
  gemPill: {
    fontSize: 10,
    fontWeight: '700',
    color: brandColors.forestDark,
    backgroundColor: brandColors.amberSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden',
  },
  destTitle: { fontSize: 16, fontWeight: '800', color: brandColors.forest },
  destTagline: { fontSize: 12, color: brandColors.inkMuted, marginTop: 2, lineHeight: 17 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  metaText: { fontSize: 12, fontWeight: '700', color: brandColors.ink },
  metaDot: { marginHorizontal: 6, color: brandColors.inkMuted },
  gemCard: {
    width: 170,
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    marginRight: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  gemImage: { width: '100%', height: 100 },
  gemBody: { padding: 10 },
  gemTitle: { fontSize: 14, fontWeight: '800', color: brandColors.forest },
  gemState: { fontSize: 11, color: brandColors.inkMuted, marginTop: 1 },
  gemPrice: { fontSize: 12, fontWeight: '700', color: brandColors.forest, marginTop: 4 },
  monthChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: brandColors.border,
    marginRight: 6,
  },
  monthChipActive: { backgroundColor: brandColors.forest, borderColor: brandColors.forest },
  monthText: { fontSize: 12, fontWeight: '700', color: brandColors.forest },
  circuitCard: {
    width: 215,
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    marginRight: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  noticeBox: {
    marginHorizontal: 16,
    marginTop: 18,
    backgroundColor: brandColors.amberSoft,
    borderColor: brandColors.amber,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  noticeText: { fontSize: 11, lineHeight: 16, color: brandColors.forestDark },
  communityBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: brandColors.forest,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  communityKicker: { color: brandColors.amber, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  communityTitle: { color: '#fff', fontSize: 17, fontWeight: '900', marginTop: 2 },
  communitySub: { color: brandColors.sand, fontSize: 12, marginTop: 2 },
  communityArrow: { color: brandColors.amber, fontSize: 22, fontWeight: '900' },
});
