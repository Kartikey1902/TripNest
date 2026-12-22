import React, { useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  DESTINATION_FOODS,
  MONTH_FULL_LABELS,
  brandColors,
  formatINR,
  getAttractionImage,
  getDestinationFullGuide,
  getFoodImage,
  getGoogleMapsDirectionsUrl,
  getOpenStreetMapUrl,
  getPackingChecklist,
  getSeasonalStatus,
  getStayAreaImage,
  getStayPartnerLinks,
  type Destination,
} from '@tripnest/shared';
import { useMobileApp } from '../context/MobileAppContext';
import { resolveDestinationImage } from '../lib/images';
import { WeatherCard } from '../components/WeatherCard';
import { MOBILE_AFFILIATE_CONFIG } from '../lib/affiliates';

interface Props {
  destination: Destination;
  onBack: () => void;
  onPlanTrip: (slug: string) => void;
}

export function DestinationDetailScreen({ destination, onBack, onPlanTrip }: Props) {
  const { favouriteSlugs, toggleFavourite } = useMobileApp();
  const isFav = favouriteSlugs.includes(destination.slug);
  const currentMonth = new Date().getMonth() + 1;
  const seasonal = getSeasonalStatus(destination, currentMonth);
  const foods = DESTINATION_FOODS[destination.slug] ?? [];
  const fullGuide = getDestinationFullGuide(destination.slug);
  const stayLinks = getStayPartnerLinks(
    destination.name,
    destination.stateName,
    MOBILE_AFFILIATE_CONFIG
  );
  const packing = getPackingChecklist(destination);
  const [packed, setPacked] = useState<Record<string, boolean>>({});
  const [openFaq, setOpenFaq] = useState<Record<string, boolean>>({});

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Image source={resolveDestinationImage(destination.coverImage)} style={styles.heroImg} />
        <View style={styles.heroOverlay} />
        <Pressable style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </Pressable>
        <View style={styles.heroBottom}>
          <Text style={styles.pill}>
            {destination.stateName} · {MONTH_FULL_LABELS[currentMonth - 1]}: {seasonal.status}
          </Text>
          <Text style={styles.title}>{destination.name}</Text>
          <Text style={styles.tagline}>{destination.tagline}</Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.ctaRow}>
          <Pressable
            style={[styles.favBtn, isFav && styles.favBtnActive]}
            onPress={() => void toggleFavourite(destination)}
          >
            <Text style={[styles.favBtnText, isFav && { color: brandColors.forestDark }]}>
              {isFav ? '♥ Saved' : '♡ Save'}
            </Text>
          </Pressable>
          <Pressable style={styles.planBtn} onPress={() => onPlanTrip(destination.slug)}>
            <Text style={styles.planBtnText}>Plan Trip Here →</Text>
          </Pressable>
        </View>

        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Best Time</Text>
            <Text style={styles.statValue}>{destination.bestTime}</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Duration</Text>
            <Text style={styles.statValue}>
              {destination.recommendedDaysMin}–{destination.recommendedDaysMax} days
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Indicative Budget</Text>
            <Text style={styles.statValue}>
              {formatINR(destination.budgetMin)} – {formatINR(destination.budgetMax)}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Nearest Hub</Text>
            <Text style={styles.statValue} numberOfLines={2}>
              {destination.nearestHub}
            </Text>
          </View>
        </View>

        <WeatherCard
          latitude={destination.latitude}
          longitude={destination.longitude}
          destinationName={destination.name}
        />

        <Text style={styles.heading}>Complete Guide</Text>
        {fullGuide ? (
          fullGuide.overviewParagraphs.map((para, i) => (
            <Text key={i} style={[styles.paragraph, i > 0 && { marginTop: 10 }]}>
              {para}
            </Text>
          ))
        ) : (
          <Text style={styles.paragraph}>{destination.description}</Text>
        )}

        {destination.permitsInfo && (
          <View style={styles.permitBox}>
            <Text style={styles.permitTitle}>⚠ Permit Advisory</Text>
            <Text style={styles.permitText}>{destination.permitsInfo}</Text>
          </View>
        )}

        {fullGuide && (
          <>
            <Text style={styles.heading}>How to Reach {destination.name}</Text>
            <View style={styles.infoCard}>
              <Text style={styles.infoBadge}>✈ BY AIR</Text>
              <Text style={styles.infoText}>{fullGuide.howToReach.air}</Text>
            </View>
            <View style={styles.infoCard}>
              <Text style={styles.infoBadge}>🚆 BY TRAIN</Text>
              <Text style={styles.infoText}>{fullGuide.howToReach.train}</Text>
            </View>
            <View style={styles.infoCard}>
              <Text style={styles.infoBadge}>🚌 BY ROAD</Text>
              <Text style={styles.infoText}>{fullGuide.howToReach.road}</Text>
            </View>
          </>
        )}

        {fullGuide && fullGuide.suggestedSchedule.length > 0 && (
          <>
            <Text style={styles.heading}>Suggested Day-by-Day Plan</Text>
            {fullGuide.suggestedSchedule.map((item) => (
              <View key={item.day} style={styles.dayCard}>
                <View style={styles.dayBadge}>
                  <Text style={styles.dayBadgeText}>{item.day}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dayTitle}>{item.title}</Text>
                  <Text style={styles.dayPlan}>{item.plan}</Text>
                </View>
              </View>
            ))}
          </>
        )}

        {fullGuide && fullGuide.whereToStay.length > 0 && (
          <>
            <Text style={styles.heading}>Best Areas to Stay</Text>
            {fullGuide.whereToStay.map((stay, idx) => (
              <View key={stay.area} style={styles.mediaCard}>
                <View style={styles.mediaImgWrap}>
                  <Image
                    source={resolveDestinationImage(
                      getStayAreaImage(destination, stay.area, stay.bestFor, idx)
                    )}
                    style={styles.mediaImg}
                  />
                  <Text style={styles.stayBadgeOverlay}>{stay.bestFor}</Text>
                </View>
                <View style={styles.mediaCardBody}>
                  <Text style={styles.stayArea}>{stay.area}</Text>
                  <Text style={styles.infoText}>{stay.note}</Text>
                </View>
              </View>
            ))}
            <View style={styles.partnerRow}>
              {stayLinks.map((link) => (
                <Pressable
                  key={link.id}
                  style={styles.partnerPill}
                  onPress={() => void Linking.openURL(link.url)}
                >
                  <Text style={styles.partnerPillText}>{link.label} ↗</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.partnerNote}>
              External stay search links — TripNest does not charge any extra fee.
            </Text>
          </>
        )}

        {fullGuide && fullGuide.seasonBreakdown.length > 0 && (
          <>
            <Text style={styles.heading}>Season-by-Season Weather</Text>
            {fullGuide.seasonBreakdown.map((s) => (
              <View key={s.season} style={styles.seasonCard}>
                <View style={styles.rowBetween}>
                  <Text style={styles.stayArea}>{s.season}</Text>
                  <Text style={styles.seasonMonths}>{s.months}</Text>
                </View>
                <Text style={styles.infoText}>{s.note}</Text>
              </View>
            ))}
          </>
        )}

        {fullGuide && (
          <>
            <Text style={styles.heading}>Daily Budget Tiers (Per Person)*</Text>
            <View style={styles.tierCard}>
              <Text style={styles.tierLabel}>BUDGET</Text>
              <Text style={styles.infoText}>{fullGuide.budgetTiers.budget}</Text>
            </View>
            <View style={[styles.tierCard, styles.tierMid]}>
              <Text style={[styles.tierLabel, { color: brandColors.forestDark }]}>MID-RANGE</Text>
              <Text style={[styles.infoText, { color: brandColors.forestDark }]}>
                {fullGuide.budgetTiers.midRange}
              </Text>
            </View>
            <View style={[styles.tierCard, styles.tierComfort]}>
              <Text style={[styles.tierLabel, { color: brandColors.amber }]}>COMFORT</Text>
              <Text style={[styles.infoText, { color: brandColors.sand }]}>
                {fullGuide.budgetTiers.comfort}
              </Text>
            </View>
          </>
        )}

        <Text style={styles.heading}>Top Attractions</Text>
        {destination.attractions.map((attr, idx) => (
          <View key={attr.id} style={styles.mediaCard}>
            <View style={styles.attrImgWrap}>
              <Image
                source={resolveDestinationImage(getAttractionImage(destination, attr, idx))}
                style={styles.mediaImg}
              />
              <Text style={styles.attrCatOverlay}>{attr.category}</Text>
              <Text style={styles.attrTimeOverlay}>{attr.bestTimeOfDay}</Text>
            </View>
            <View style={styles.mediaCardBody}>
              <Text style={styles.attrName}>{attr.name}</Text>
              <Text style={styles.attrDesc}>{attr.description}</Text>
              <View style={styles.rowBetween}>
                <Text style={styles.attrFee}>
                  ~{attr.visitDurationHours} hr ·{' '}
                  {attr.entryFeeEstimate === 0 ? 'Free / Nominal' : formatINR(attr.entryFeeEstimate)}
                </Text>
                <Pressable
                  onPress={() =>
                    void Linking.openURL(
                      getGoogleMapsDirectionsUrl(attr.latitude, attr.longitude, attr.name)
                    )
                  }
                >
                  <Text style={styles.routeLink}>Directions ↗</Text>
                </Pressable>
              </View>
            </View>
          </View>
        ))}

        <Text style={styles.heading}>Maps &amp; Navigation</Text>
        <View style={styles.mapRow}>
          <Pressable
            style={styles.mapBtn}
            onPress={() =>
              void Linking.openURL(
                getOpenStreetMapUrl(destination.latitude, destination.longitude)
              )
            }
          >
            <Text style={styles.mapBtnText}>Open in OSM ↗</Text>
          </Pressable>
          <Pressable
            style={[styles.mapBtn, { backgroundColor: brandColors.forest }]}
            onPress={() =>
              void Linking.openURL(
                getGoogleMapsDirectionsUrl(
                  destination.latitude,
                  destination.longitude,
                  destination.name
                )
              )
            }
          >
            <Text style={[styles.mapBtnText, { color: '#fff' }]}>Google Directions ↗</Text>
          </Pressable>
        </View>

        <Text style={styles.heading}>Travel Tips</Text>
        {destination.travelTips.map((tip, i) => (
          <Text key={i} style={styles.tip}>
            • {tip}
          </Text>
        ))}

        {fullGuide && fullGuide.localEtiquette.length > 0 && (
          <View style={styles.etiquetteBox}>
            <Text style={styles.etiquetteTitle}>Local Etiquette &amp; Notes</Text>
            {fullGuide.localEtiquette.map((note, i) => (
              <Text key={i} style={styles.etiquetteItem}>
                • {note}
              </Text>
            ))}
          </View>
        )}

        {fullGuide && fullGuide.faqs.length > 0 && (
          <>
            <Text style={styles.heading}>Frequently Asked Questions</Text>
            {fullGuide.faqs.map((faq) => {
              const isOpen = Boolean(openFaq[faq.q]);
              return (
                <Pressable
                  key={faq.q}
                  onPress={() => setOpenFaq((prev) => ({ ...prev, [faq.q]: !prev[faq.q] }))}
                  style={styles.faqCard}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.faqQ}>{faq.q}</Text>
                    <Text style={styles.faqToggle}>{isOpen ? '−' : '+'}</Text>
                  </View>
                  {isOpen && <Text style={styles.faqA}>{faq.a}</Text>}
                </Pressable>
              );
            })}
          </>
        )}

        {foods.length > 0 && (
          <>
            <Text style={styles.heading}>Must-Try Local Dishes</Text>
            <View style={styles.foodGrid}>
              {foods.map((dish) => (
                <View key={dish} style={styles.foodCard}>
                  <Image
                    source={resolveDestinationImage(getFoodImage(dish))}
                    style={styles.foodImg}
                  />
                  <Text style={styles.foodName} numberOfLines={2}>
                    {dish}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}

        <Text style={styles.heading}>Packing &amp; Permit Checklist</Text>
        {packing.map((group) => (
          <View key={group.category} style={styles.packCard}>
            <Text style={styles.packTitle}>{group.category}</Text>
            {group.items.map((item) => {
              const key = `${group.category}:${item}`;
              const done = Boolean(packed[key]);
              return (
                <Pressable
                  key={key}
                  onPress={() => setPacked((prev) => ({ ...prev, [key]: !prev[key] }))}
                  style={styles.packRow}
                >
                  <Text style={styles.packCheck}>{done ? '☑' : '☐'}</Text>
                  <Text style={[styles.packItem, done && { textDecorationLine: 'line-through', opacity: 0.6 }]}>
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}

        <Text style={styles.attribution}>
          Data last checked: {destination.lastCheckedAt} · {destination.coverImageSource}
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf9f6' },
  content: { paddingBottom: 32 },
  hero: { height: 260, backgroundColor: brandColors.forestDark, position: 'relative' },
  heroImg: { position: 'absolute', width: '100%', height: '100%' },
  heroOverlay: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(12,41,35,0.45)',
  },
  backBtn: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },
  backText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  heroBottom: { position: 'absolute', bottom: 16, left: 16, right: 16 },
  pill: { color: brandColors.amber, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 },
  title: { color: '#fff', fontSize: 30, fontWeight: '900', marginTop: 2 },
  tagline: { color: brandColors.sand, fontSize: 13, marginTop: 2 },
  body: { padding: 16 },
  ctaRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  favBtn: {
    borderWidth: 1,
    borderColor: brandColors.border,
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  favBtnActive: { backgroundColor: brandColors.amber, borderColor: brandColors.amber },
  favBtnText: { fontWeight: '800', color: brandColors.forest, fontSize: 14 },
  planBtn: {
    flex: 1,
    backgroundColor: brandColors.forest,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  planBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  statLabel: { fontSize: 10, color: brandColors.inkMuted, fontWeight: '700' },
  statValue: { fontSize: 13, color: brandColors.forest, fontWeight: '800', marginTop: 3 },
  heading: { fontSize: 18, fontWeight: '800', color: brandColors.forest, marginTop: 20, marginBottom: 8 },
  paragraph: { fontSize: 14, color: brandColors.inkMuted, lineHeight: 21 },
  permitBox: {
    marginTop: 16,
    backgroundColor: brandColors.amberSoft,
    borderColor: brandColors.amber,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  permitTitle: { fontSize: 13, fontWeight: '800', color: brandColors.forestDark },
  permitText: { fontSize: 12, color: brandColors.forestDark, marginTop: 4, lineHeight: 18 },
  attrCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
    marginBottom: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  attrName: { flex: 1, fontSize: 14, fontWeight: '800', color: brandColors.forest },
  attrTime: { fontSize: 11, color: brandColors.amber, fontWeight: '700', textTransform: 'capitalize' },
  attrDesc: { fontSize: 12, color: brandColors.inkMuted, marginVertical: 5, lineHeight: 17 },
  attrFee: { fontSize: 11, fontWeight: '700', color: brandColors.ink },
  routeLink: { fontSize: 12, fontWeight: '800', color: brandColors.forest },
  mapRow: { flexDirection: 'row', gap: 10 },
  mapBtn: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  mapBtnText: { fontSize: 13, fontWeight: '800', color: brandColors.forest },
  tip: { fontSize: 13, color: brandColors.inkMuted, lineHeight: 20, marginBottom: 4 },
  attribution: { fontSize: 11, color: brandColors.inkMuted, marginTop: 18 },
  foodGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  foodCard: {
    width: '48%',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
    overflow: 'hidden',
  },
  foodImg: { width: '100%', height: 96, backgroundColor: brandColors.sand },
  foodName: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: '800',
    color: brandColors.forest,
  },
  mediaCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: brandColors.border,
    overflow: 'hidden',
    marginBottom: 12,
  },
  mediaImgWrap: { height: 132, position: 'relative', backgroundColor: brandColors.sage },
  attrImgWrap: { height: 152, position: 'relative', backgroundColor: brandColors.sage },
  mediaImg: { width: '100%', height: '100%' },
  mediaCardBody: { padding: 12 },
  stayBadgeOverlay: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: brandColors.amber,
    color: brandColors.forestDark,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden',
  },
  attrCatOverlay: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    color: brandColors.forest,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
  },
  attrTimeOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(12,41,35,0.75)',
    color: '#fff',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'capitalize',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
  },
  packCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
    padding: 12,
    marginBottom: 8,
  },
  packTitle: { fontSize: 12, fontWeight: '800', color: brandColors.forest, marginBottom: 6 },
  packRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 4 },
  packCheck: { fontSize: 15, color: brandColors.forest },
  packItem: { flex: 1, fontSize: 12, color: brandColors.ink, lineHeight: 17 },
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
    padding: 12,
    marginBottom: 8,
  },
  infoBadge: { fontSize: 10, fontWeight: '800', color: brandColors.forest, letterSpacing: 0.6 },
  infoText: { fontSize: 12, color: brandColors.inkMuted, lineHeight: 18, marginTop: 4 },
  dayCard: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
    padding: 12,
    marginBottom: 8,
  },
  dayBadge: {
    backgroundColor: brandColors.forest,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  dayBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  dayTitle: { fontSize: 13, fontWeight: '800', color: brandColors.forest },
  dayPlan: { fontSize: 12, color: brandColors.inkMuted, lineHeight: 18, marginTop: 3 },
  bestForPill: {
    alignSelf: 'flex-start',
    backgroundColor: brandColors.amberSoft,
    color: brandColors.forestDark,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    overflow: 'hidden',
    marginBottom: 4,
  },
  stayArea: { fontSize: 14, fontWeight: '800', color: brandColors.forest },
  seasonCard: {
    backgroundColor: brandColors.sand,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
    padding: 12,
    marginBottom: 8,
  },
  seasonMonths: {
    fontSize: 11,
    fontWeight: '700',
    color: brandColors.forest,
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
  tierCard: {
    backgroundColor: brandColors.sage,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
    padding: 12,
    marginBottom: 8,
  },
  tierMid: { backgroundColor: brandColors.amberSoft, borderColor: brandColors.amber },
  tierComfort: { backgroundColor: brandColors.forest, borderColor: brandColors.forest },
  tierLabel: { fontSize: 10, fontWeight: '800', color: brandColors.forest, letterSpacing: 0.7 },
  etiquetteBox: {
    marginTop: 14,
    backgroundColor: brandColors.sage,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
    padding: 12,
  },
  etiquetteTitle: { fontSize: 14, fontWeight: '800', color: brandColors.forest, marginBottom: 6 },
  etiquetteItem: { fontSize: 12, color: brandColors.ink, lineHeight: 18, marginBottom: 4 },
  faqCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
    padding: 12,
    marginBottom: 8,
  },
  faqQ: { flex: 1, fontSize: 13, fontWeight: '800', color: brandColors.forest, paddingRight: 8 },
  faqToggle: { fontSize: 18, fontWeight: '800', color: brandColors.amber },
  faqA: { fontSize: 12, color: brandColors.inkMuted, lineHeight: 18, marginTop: 6 },
  partnerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  partnerPill: {
    borderWidth: 1,
    borderColor: brandColors.forest,
    backgroundColor: brandColors.sage,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  partnerPillText: { fontSize: 11, fontWeight: '800', color: brandColors.forest },
  partnerNote: { fontSize: 10, color: brandColors.inkMuted, marginTop: 6 },
});
