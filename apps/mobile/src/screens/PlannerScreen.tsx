import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  TRAVEL_STYLE_LABELS,
  brandColors,
  estimateTransportOptions,
  formatINR,
  formatTripAsShareText,
  formatWhatsAppShareText,
  generateTripPlan,
  getGoogleMapsRouteUrl,
  getTransportCheckLink,
  getTravelRouteSteps,
  getWhatsAppUrl,
  planToSavedTrip,
  type GeneratedTripPlan,
  type TransportMode,
  type TravelStyle,
  type TripPace,
} from '@tripnest/shared';
import { useMobileApp } from '../context/MobileAppContext';
import { MOBILE_AFFILIATE_CONFIG } from '../lib/affiliates';

interface Props {
  initialDestinationSlug?: string;
  onGoToAuth?: () => void;
}

const STYLE_KEYS: TravelStyle[] = ['budget', 'balanced', 'comfort', 'adventure', 'nature'];
const PACE_KEYS: TripPace[] = ['relaxed', 'moderate', 'packed'];

export function PlannerScreen({ initialDestinationSlug, onGoToAuth }: Props) {
  const { destinations, saveTrip, user } = useMobileApp();
  const sortedDestinations = useMemo(
    () => [...destinations].sort((a, b) => a.name.localeCompare(b.name)),
    [destinations]
  );
  const [destSlug, setDestSlug] = useState(initialDestinationSlug ?? '');
  const [startLocation, setStartLocation] = useState('');
  const [days, setDays] = useState('');
  const [pax, setPax] = useState('');
  const [budget, setBudget] = useState('');
  const [style, setStyle] = useState<TravelStyle>('balanced');
  const [pace, setPace] = useState<TripPace>('moderate');
  const [splitFriends, setSplitFriends] = useState(2);
  const [selectedMode, setSelectedMode] = useState<TransportMode | null>(null);
  const [plan, setPlan] = useState<GeneratedTripPlan | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [genText, setGenText] = useState('Checking curated attractions & hidden gems…');
  const spinAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!isGenerating) {
      spinAnim.stopAnimation();
      spinAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1100,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [isGenerating, spinAnim]);

  const spinInterpolate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  useEffect(() => {
    if (!user && plan) {
      setPlan(null);
    }
  }, [user, plan]);

  const selectedDest = useMemo(
    () => (destSlug ? sortedDestinations.find((d) => d.slug === destSlug) : undefined),
    [sortedDestinations, destSlug]
  );

  const transport = useMemo(
    () =>
      plan && plan.startLocation.trim()
        ? estimateTransportOptions(plan.startLocation, plan.destination, style)
        : null,
    [plan, style]
  );

  const activeMode: TransportMode = selectedMode ?? transport?.recommendedMode ?? 'train';

  const routePlan = useMemo(
    () =>
      plan && plan.startLocation.trim()
        ? getTravelRouteSteps(plan.startLocation, plan.destination, activeMode, style)
        : null,
    [plan, activeMode, style]
  );

  const displayedExpenses = useMemo(() => {
    if (!plan) return [];
    const opt = transport?.options.find((o) => o.mode === activeMode);
    if (!opt || !opt.available) return plan.expenses;
    const total = Math.round(opt.fareRoundTripEstimate * plan.travellerCount);
    return plan.expenses.map((e) =>
      e.category === 'transport'
        ? {
            ...e,
            estimatedAmount: total,
            perPersonAmount: Math.round(total / plan.travellerCount),
            notes: `${opt.label} (~${opt.estimatedDurationText} each way)`,
          }
        : e
    );
  }, [plan, transport, activeMode]);

  const displayedTotal = useMemo(
    () => displayedExpenses.reduce((s, e) => s + e.estimatedAmount, 0),
    [displayedExpenses]
  );

  const handleGenerate = () => {
    if (!user) {
      setShowLoginModal(true);
      return;
    }
    if (!selectedDest) {
      Alert.alert('Select Destination', 'Please choose a destination first.');
      return;
    }
    if (!startLocation.trim()) {
      Alert.alert('Starting City Missing', 'Please enter your starting city first.');
      return;
    }
    const numDays = Number(days);
    const numPax = Number(pax);
    const numBudget = Number(budget);
    if (!numDays || numDays < 1 || numDays > 14) {
      Alert.alert('Invalid Days', 'Please enter trip duration between 1 and 14 days.');
      return;
    }
    if (!numPax || numPax < 1 || numPax > 30) {
      Alert.alert('Invalid Travellers', 'Please enter number of travellers (1–30).');
      return;
    }
    if (!numBudget || numBudget < 1000) {
      Alert.alert('Invalid Budget', 'Please enter a target total budget (at least ₹1,000).');
      return;
    }
    setGenText('Checking curated attractions & hidden gems…');
    setIsGenerating(true);

    const t1 = setTimeout(() => setGenText('Comparing Flight, Train & Bus routes…'), 620);
    const t2 = setTimeout(() => setGenText('Balancing your day-wise schedule & budget…'), 1250);
    setTimeout(() => {
      clearTimeout(t1);
      clearTimeout(t2);
      const generated = generateTripPlan(selectedDest, {
        destinationSlug: selectedDest.slug,
        startLocation: startLocation.trim(),
        durationDays: numDays,
        travellerCount: numPax,
        totalBudget: numBudget,
        travelStyle: style,
        pace,
        includeHiddenGems: true,
      });
      setSplitFriends(Math.max(1, Math.min(12, numPax)));
      setPlan(generated);
      setIsGenerating(false);
    }, 1850);
  };

  const handleSave = async () => {
    if (!user) {
      setShowLoginModal(true);
      return;
    }
    if (!plan) return;
    const saved = planToSavedTrip({
      ...plan,
      expenses: displayedExpenses,
      estimatedTotal: displayedTotal,
      estimatedPerPerson: Math.round(displayedTotal / Math.max(1, plan.travellerCount)),
    });
    await saveTrip(saved);
    Alert.alert('Trip Saved', `"${plan.tripName}" has been added to your Saved Trips.`);
  };

  const handleShare = async () => {
    if (!plan) return;
    const text = formatTripAsShareText(
      planToSavedTrip({
        ...plan,
        expenses: displayedExpenses,
        estimatedTotal: displayedTotal,
        estimatedPerPerson: Math.round(displayedTotal / Math.max(1, plan.travellerCount)),
      })
    );
    await Share.share({ message: text, title: plan.tripName });
  };

  const dayNumbers = plan
    ? [...new Set(plan.itinerary.map((i) => i.dayNumber))].sort((a, b) => a - b)
    : [];

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.kicker}>RULE-BASED ENGINE</Text>
        <Text style={styles.title}>Trip Planner &amp; Budget</Text>
        <Text style={styles.subtitle}>Indicative estimates based on curated Eastern India data.</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Destination</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
          {sortedDestinations.map((d) => (
            <Pressable
              key={d.slug}
              style={[styles.chip, destSlug === d.slug && styles.chipActive]}
              onPress={() => setDestSlug(d.slug)}
            >
              <Text style={[styles.chipText, destSlug === d.slug && styles.chipTextActive]}>
                {d.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.label}>Starting City</Text>
        <TextInput
          value={startLocation}
          onChangeText={setStartLocation}
          style={styles.input}
          placeholder="Kolkata, Guwahati..."
        />

        <View style={styles.row3}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Days</Text>
            <TextInput
              value={days}
              onChangeText={setDays}
              keyboardType="number-pad"
              placeholder="e.g., 4"
              style={styles.input}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Travellers</Text>
            <TextInput
              value={pax}
              onChangeText={setPax}
              keyboardType="number-pad"
              placeholder="e.g., 2"
              style={styles.input}
            />
          </View>
          <View style={{ flex: 1.5 }}>
            <Text style={styles.label}>Budget (₹)</Text>
            <TextInput
              value={budget}
              onChangeText={setBudget}
              keyboardType="number-pad"
              placeholder="e.g., 25000"
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.label}>Travel Style</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
          {STYLE_KEYS.map((k) => (
            <Pressable
              key={k}
              style={[styles.chip, style === k && styles.chipActive]}
              onPress={() => setStyle(k)}
            >
              <Text style={[styles.chipText, style === k && styles.chipTextActive]}>
                {TRAVEL_STYLE_LABELS[k]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <Text style={styles.label}>Pace</Text>
        <View style={styles.row3}>
          {PACE_KEYS.map((k) => (
            <Pressable
              key={k}
              style={[styles.paceBtn, pace === k && styles.chipActive]}
              onPress={() => setPace(k)}
            >
              <Text style={[styles.chipText, pace === k && styles.chipTextActive, { textTransform: 'capitalize' }]}>
                {k}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={({ pressed }) => [styles.genBtn, pressed && { transform: [{ scale: 0.97 }], opacity: 0.9 }]}
          onPress={handleGenerate}
        >
          <Text style={styles.genBtnText}>Generate Itinerary</Text>
        </Pressable>
      </View>

      {!user && !plan && (
        <View style={styles.lockCard}>
          <Text style={styles.lockBadge}>🔒 LOGIN REQUIRED TO PLAN</Text>
          <Text style={styles.lockTitle}>Sign in to view your itinerary</Text>
          <Text style={styles.lockText}>
            Guests can freely explore destinations, guides, and seasonal picks. Sign in to generate
            day-wise plans, compare transport costs, and save trips.
          </Text>
          <Pressable
            style={styles.lockBtn}
            onPress={() => onGoToAuth?.()}
          >
            <Text style={styles.lockBtnText}>Sign In / Create Account →</Text>
          </Pressable>
        </View>
      )}

      {plan && (
        <View style={styles.results}>
          <View style={styles.summaryCard}>
            <Text style={styles.planTitle}>{plan.tripName}</Text>
            <Text style={styles.planMeta}>
              {plan.startLocation} → {plan.destination.name} · {plan.durationDays}d · {plan.travellerCount} pax
            </Text>
            <View style={styles.totalRow}>
              <View>
                <Text style={styles.smallLabel}>Estimated Total</Text>
                <Text style={styles.bigVal}>{formatINR(displayedTotal)}</Text>
              </View>
              <View>
                <Text style={styles.smallLabel}>Per Person</Text>
                <Text style={styles.bigVal}>{formatINR(plan ? displayedTotal / plan.travellerCount : 0)}</Text>
              </View>
            </View>
            <View style={styles.splitRow}>
              <Text style={styles.splitLabel}>Split cost ({splitFriends} friends):</Text>
              <View style={styles.splitControls}>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => setSplitFriends((n) => Math.max(1, n - 1))}
                >
                  <Text style={styles.stepBtnText}>−</Text>
                </Pressable>
                <Text style={styles.splitVal}>
                  {formatINR(displayedTotal / Math.max(1, splitFriends))}/ea
                </Text>
                <Pressable
                  style={styles.stepBtn}
                  onPress={() => setSplitFriends((n) => Math.min(12, n + 1))}
                >
                  <Text style={styles.stepBtnText}>+</Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.actionRow}>
              <Pressable
                style={({ pressed }) => [styles.saveBtn, pressed && styles.btnPressed]}
                onPress={() => void handleSave()}
              >
                <Text style={styles.saveBtnText}>Save Trip</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.shareBtn, pressed && styles.btnPressed]}
                onPress={() => void handleShare()}
              >
                <Text style={styles.shareBtnText}>Share</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.waBtn, pressed && styles.btnPressed]}
                onPress={() =>
                  void Linking.openURL(
                    getWhatsAppUrl(
                      formatWhatsAppShareText(
                        planToSavedTrip({
                          ...plan,
                          expenses: displayedExpenses,
                          estimatedTotal: displayedTotal,
                          estimatedPerPerson: Math.round(
                            displayedTotal / Math.max(1, plan.travellerCount)
                          ),
                        }),
                        splitFriends
                      )
                    )
                  )
                }
              >
                <Text style={styles.waBtnText}>WhatsApp</Text>
              </Pressable>
            </View>
          </View>

          {transport && (
            <View style={styles.card}>
              <Text style={styles.subTitle}>
                How to Reach ({transport.originLabel} → {transport.destinationName})
              </Text>
              <Text style={styles.transportSub}>
                {transport.isSameCity
                  ? 'Origin is close to destination — local transit is quickest.'
                  : `~${transport.approxDistanceKm} km road distance · Tap a mode to update your budget:`}
              </Text>
              {transport.options.map((opt) => {
                const active = activeMode === opt.mode && opt.available;
                const icon = opt.mode === 'flight' ? '✈' : opt.mode === 'train' ? '🚆' : '🚌';
                return (
                  <Pressable
                    key={opt.mode}
                    disabled={!opt.available}
                    onPress={() => setSelectedMode(opt.mode)}
                    style={({ pressed }) => [
                      styles.transportRow,
                      active && styles.transportRowActive,
                      !opt.available && { opacity: 0.5 },
                      pressed && opt.available && styles.btnPressed,
                    ]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.transportTitle, active && { color: '#fff' }]}>
                        {icon} {opt.label}{' '}
                        {opt.recommended ? '★' : ''}
                      </Text>
                      <Text style={[styles.transportTime, active && { color: brandColors.amber }]}>
                        {opt.estimatedDurationText}
                      </Text>
                      <Text style={[styles.transportDesc, active && { color: brandColors.sand }]}>
                        {opt.routeSummary}
                      </Text>
                    </View>
                    {opt.available && (
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.transportFare, active && { color: '#fff' }]}>
                          {formatINR(opt.fareOneWayMin)}–{formatINR(opt.fareOneWayMax)}
                        </Text>
                        <Text style={[styles.transportFareSub, active && { color: brandColors.sand }]}>
                          one-way / ea
                        </Text>
                        <Text style={[styles.transportFareSub, { fontWeight: '800', marginTop: 2 }, active && { color: brandColors.amber }]}>
                          ~{formatINR(opt.fareRoundTripEstimate * Math.max(1, Number(pax) || 1))} RT total
                        </Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
              <View style={styles.extLinksRow}>
                {(() => {
                  const checkLink = getTransportCheckLink(
                    activeMode,
                    transport.originLabel,
                    transport.destinationName,
                    MOBILE_AFFILIATE_CONFIG
                  );
                  return (
                    <Pressable
                      style={styles.extBtn}
                      onPress={() => void Linking.openURL(checkLink.url)}
                    >
                      <Text style={styles.extBtnText}>{checkLink.label} ↗</Text>
                    </Pressable>
                  );
                })()}
                <Pressable
                  style={styles.extBtn}
                  onPress={() =>
                    void Linking.openURL(
                      routePlan?.mapsUrl ??
                        getGoogleMapsRouteUrl(
                          transport.originLabel,
                          plan.destination.latitude,
                          plan.destination.longitude,
                          activeMode
                        )
                    )
                  }
                >
                  <Text style={styles.extBtnText}>
                    {activeMode === 'flight'
                      ? 'Airport Route ↗'
                      : activeMode === 'train'
                        ? 'Station Route ↗'
                        : 'Road Map ↗'}
                  </Text>
                </Pressable>
              </View>

              {routePlan && (
                <View style={styles.routeBox}>
                  <Text style={styles.routeKicker}>
                    ROUTE BY {routePlan.mode === 'flight' ? 'FLIGHT' : routePlan.mode === 'train' ? 'TRAIN' : 'BUS / ROAD'}
                  </Text>
                  <Text style={styles.routeHeadline}>{routePlan.headline}</Text>
                  {routePlan.steps.map((step, idx) => (
                    <View key={step.stepNumber} style={styles.routeStepRow}>
                      <View style={styles.routeRail}>
                        <View
                          style={[
                            styles.routeDot,
                            step.kind === 'main' && { backgroundColor: brandColors.forest },
                            step.kind === 'arrival' && { backgroundColor: brandColors.amber },
                          ]}
                        >
                          <Text
                            style={[
                              styles.routeDotText,
                              step.kind === 'main' && { color: '#fff' },
                            ]}
                          >
                            {step.stepNumber}
                          </Text>
                        </View>
                        {idx < routePlan.steps.length - 1 && <View style={styles.routeLine} />}
                      </View>
                      <View style={{ flex: 1, paddingBottom: 10 }}>
                        <View style={styles.routeStepHead}>
                          <Text style={styles.routeStepTitle}>{step.title}</Text>
                          <Text style={styles.routeStepDur}>{step.durationText}</Text>
                        </View>
                        <Text style={styles.routeStepSub}>{step.subtitle}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}

          <View style={styles.card}>
            <Text style={styles.subTitle}>Budget Breakdown (Indicative)</Text>
            {displayedExpenses.map((exp) => (
              <View key={exp.id} style={styles.expRow}>
                <Text style={styles.expLabel}>{exp.label}</Text>
                <Text style={styles.expVal}>{formatINR(exp.estimatedAmount)}</Text>
              </View>
            ))}
          </View>

          {dayNumbers.map((day) => (
            <View key={day} style={styles.dayCard}>
              <View style={styles.dayHeader}>
                <Text style={styles.dayHeaderText}>Day {day}</Text>
              </View>
              {plan.itinerary
                .filter((i) => i.dayNumber === day)
                .map((item) => (
                  <View key={item.id} style={styles.itemRow}>
                    <Text style={styles.slotBadge}>{item.timeSlot}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.itemTitle}>{item.activityTitle}</Text>
                      <Text style={styles.itemDesc}>{item.description}</Text>
                    </View>
                  </View>
                ))}
            </View>
          ))}

          <View style={styles.disclaimer}>
            <Text style={styles.disclaimerText}>{plan.disclaimer}</Text>
          </View>
        </View>
      )}

      {/* Branded TripNest Circular Loading Overlay */}
      <Modal visible={isGenerating} transparent animationType="fade">
        <View style={styles.loaderBackdrop}>
          <View style={styles.loaderCard}>
            <View style={styles.loaderRingWrap}>
              <View style={styles.loaderRingBase} />
              <Animated.View
                style={[
                  styles.loaderRingSpin,
                  { transform: [{ rotate: spinInterpolate }] },
                ]}
              />
              <View style={styles.loaderLogoBox}>
                <Ionicons name="compass" size={32} color={brandColors.forestDark} />
              </View>
            </View>
            <Text style={styles.loaderBrand}>TRIPNEST</Text>
            <Text style={styles.loaderSub}>
              CRAFTING YOUR {(selectedDest?.name ?? '').toUpperCase()} TRIP
            </Text>
            <Text style={styles.loaderMsg}>{genText}</Text>
          </View>
        </View>
      </Modal>

      {/* Login Required Popup Modal */}
      <Modal
        visible={showLoginModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLoginModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalLockIcon}>🔒</Text>
              <Text style={styles.modalTitle}>Please login to check your itinerary</Text>
              <Text style={styles.modalSub}>
                Sign in or create a free account to generate day-wise itineraries, check transport
                costs, and save your trips.
              </Text>
            </View>
            <View style={styles.modalBody}>
              <Text style={styles.modalBullet}>✓ Full day-wise itinerary &amp; activities</Text>
              <Text style={styles.modalBullet}>✓ Flight, Train &amp; Bus time + cost breakdown</Text>
              <Text style={styles.modalBullet}>✓ Save, share on WhatsApp &amp; sync with web</Text>

              <Pressable
                style={styles.modalPrimaryBtn}
                onPress={() => {
                  setShowLoginModal(false);
                  onGoToAuth?.();
                }}
              >
                <Text style={styles.modalPrimaryText}>Sign In / Create Account</Text>
              </Pressable>
              <Pressable
                style={styles.modalSecondaryBtn}
                onPress={() => setShowLoginModal(false)}
              >
                <Text style={styles.modalSecondaryText}>Continue Exploring</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf9f6' },
  content: { paddingBottom: 32 },
  header: { backgroundColor: brandColors.forest, padding: 18 },
  kicker: { color: brandColors.amber, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 2 },
  subtitle: { color: brandColors.sand, fontSize: 12, marginTop: 2 },
  card: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  label: { fontSize: 12, fontWeight: '700', color: brandColors.forest, marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    color: brandColors.ink,
    backgroundColor: '#faf9f6',
  },
  row3: { flexDirection: 'row', gap: 8 },
  chips: { flexDirection: 'row' },
  chip: {
    backgroundColor: brandColors.sage,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
    marginRight: 8,
  },
  paceBtn: {
    flex: 1,
    backgroundColor: brandColors.sage,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  chipActive: { backgroundColor: brandColors.forest },
  chipText: { fontSize: 12, fontWeight: '700', color: brandColors.forest },
  chipTextActive: { color: '#fff' },
  genBtn: {
    marginTop: 16,
    backgroundColor: brandColors.forest,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  genBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  results: { marginTop: 12 },
  summaryCard: {
    marginHorizontal: 16,
    marginTop: 8,
    backgroundColor: brandColors.sand,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: brandColors.amber,
  },
  planTitle: { fontSize: 18, fontWeight: '900', color: brandColors.forest },
  planMeta: { fontSize: 12, color: brandColors.inkMuted, marginTop: 2 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  smallLabel: { fontSize: 11, color: brandColors.inkMuted },
  bigVal: { fontSize: 20, fontWeight: '900', color: brandColors.forest },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  saveBtn: {
    flex: 1,
    backgroundColor: brandColors.forest,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  shareBtn: {
    flex: 1,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: brandColors.forest,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  shareBtnText: { color: brandColors.forest, fontWeight: '800', fontSize: 13 },
  waBtn: {
    flex: 1,
    backgroundColor: '#16a34a',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  waBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  splitRow: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  splitLabel: { fontSize: 12, fontWeight: '700', color: brandColors.forest },
  splitControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: brandColors.sage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: { fontSize: 16, fontWeight: '900', color: brandColors.forest },
  splitVal: { fontSize: 13, fontWeight: '900', color: brandColors.forest },
  subTitle: { fontSize: 15, fontWeight: '800', color: brandColors.forest, marginBottom: 8 },
  expRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: brandColors.sage,
  },
  expLabel: { fontSize: 13, color: brandColors.ink },
  expVal: { fontSize: 13, fontWeight: '800', color: brandColors.forest },
  dayCard: {
    marginHorizontal: 16,
    marginTop: 12,
    backgroundColor: '#fff',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  dayHeader: { backgroundColor: brandColors.sage, paddingHorizontal: 14, paddingVertical: 8 },
  dayHeaderText: { fontWeight: '800', color: brandColors.forest, fontSize: 14 },
  itemRow: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f3f1',
  },
  slotBadge: {
    alignSelf: 'flex-start',
    backgroundColor: brandColors.sand,
    color: brandColors.forest,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden',
  },
  itemTitle: { fontSize: 13, fontWeight: '800', color: brandColors.forest },
  itemDesc: { fontSize: 12, color: brandColors.inkMuted, marginTop: 2, lineHeight: 17 },
  disclaimer: {
    margin: 16,
    padding: 12,
    borderRadius: 12,
    backgroundColor: brandColors.amberSoft,
    borderWidth: 1,
    borderColor: brandColors.amber,
  },
  disclaimerText: { fontSize: 11, color: brandColors.forestDark, lineHeight: 16 },
  transportSub: { fontSize: 11, color: brandColors.inkMuted, marginBottom: 10 },
  transportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: brandColors.sage,
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  transportRowActive: {
    backgroundColor: brandColors.forest,
    borderColor: brandColors.forest,
  },
  transportTitle: { fontSize: 13, fontWeight: '800', color: brandColors.forest },
  transportTime: { fontSize: 15, fontWeight: '900', color: brandColors.forestLight, marginTop: 2 },
  transportDesc: { fontSize: 11, color: brandColors.inkMuted, marginTop: 2, lineHeight: 15 },
  transportFare: { fontSize: 13, fontWeight: '900', color: brandColors.forest },
  transportFareSub: { fontSize: 10, color: brandColors.inkMuted },
  extLinksRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  extBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 10,
    paddingVertical: 8,
    alignItems: 'center',
    backgroundColor: '#faf9f6',
  },
  extBtnText: { fontSize: 12, fontWeight: '700', color: brandColors.forest },
  routeBox: {
    marginTop: 12,
    backgroundColor: brandColors.sand,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  routeKicker: { fontSize: 10, fontWeight: '900', color: brandColors.amber, letterSpacing: 1 },
  routeHeadline: { fontSize: 13, fontWeight: '800', color: brandColors.forest, marginTop: 2, marginBottom: 10 },
  routeStepRow: { flexDirection: 'row', gap: 10 },
  routeRail: { alignItems: 'center', width: 24 },
  routeDot: {
    width: 22,
    height: 22,
    borderRadius: 99,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: brandColors.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  routeDotText: { fontSize: 10, fontWeight: '900', color: brandColors.forest },
  routeLine: { width: 2, flex: 1, backgroundColor: '#c9d7cf', marginVertical: 2 },
  routeStepHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  routeStepTitle: { flex: 1, fontSize: 12, fontWeight: '800', color: brandColors.forest },
  routeStepDur: { fontSize: 10, fontWeight: '700', color: brandColors.forestLight },
  routeStepSub: { fontSize: 11, color: brandColors.inkMuted, marginTop: 1, lineHeight: 15 },
  lockCard: {
    margin: 16,
    backgroundColor: brandColors.forest,
    borderRadius: 18,
    padding: 18,
  },
  lockBadge: { color: brandColors.amber, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  lockTitle: { color: '#fff', fontSize: 20, fontWeight: '900', marginTop: 6 },
  lockText: { color: brandColors.sand, fontSize: 12, lineHeight: 18, marginTop: 4 },
  lockBtn: {
    marginTop: 14,
    backgroundColor: brandColors.amber,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  lockBtnText: { color: brandColors.forestDark, fontWeight: '900', fontSize: 13 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 41, 35, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#fff',
    borderRadius: 24,
    overflow: 'hidden',
  },
  modalHeader: { backgroundColor: brandColors.forest, padding: 20 },
  modalLockIcon: { fontSize: 26 },
  modalTitle: { color: '#fff', fontSize: 20, fontWeight: '900', marginTop: 8 },
  modalSub: { color: brandColors.sand, fontSize: 12, lineHeight: 18, marginTop: 4 },
  modalBody: { padding: 20 },
  modalBullet: { fontSize: 13, color: brandColors.forest, fontWeight: '600', marginBottom: 6 },
  modalPrimaryBtn: {
    marginTop: 14,
    backgroundColor: brandColors.forest,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  modalPrimaryText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  modalSecondaryBtn: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  modalSecondaryText: { color: brandColors.inkMuted, fontWeight: '700', fontSize: 13 },
  loaderBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 41, 35, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loaderCard: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: 'rgba(18, 60, 51, 0.96)',
    borderRadius: 26,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    paddingVertical: 30,
    paddingHorizontal: 22,
    alignItems: 'center',
  },
  loaderRingWrap: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderRingBase: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  loaderRingSpin: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 4,
    borderColor: 'transparent',
    borderTopColor: brandColors.amber,
    borderRightColor: 'rgba(224,154,56,0.65)',
  },
  loaderLogoBox: {
    width: 58,
    height: 58,
    borderRadius: 18,
    backgroundColor: brandColors.amber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderBrand: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 2.5,
    marginTop: 18,
  },
  loaderSub: {
    color: brandColors.amber,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginTop: 4,
  },
  loaderMsg: {
    color: brandColors.sand,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 10,
    lineHeight: 18,
  },
  btnPressed: {
    transform: [{ scale: 0.96 }],
    opacity: 0.88,
  },
});
