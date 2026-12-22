import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { TRAVEL_STYLE_LABELS, brandColors, type TravelStyle } from '@tripnest/shared';
import { useMobileApp } from '../context/MobileAppContext';
import { resolveDestinationImage } from '../lib/images';
import { getMobileSupabase, isMobileSupabaseConfigured } from '../lib/supabase';

export function ProfileScreen() {
  const {
    backendMode,
    user,
    savedTrips,
    favouriteSlugs,
    themeMode,
    isDark,
    setThemeMode,
    signInDemo,
    signOut,
    refreshRemote,
  } = useMobileApp();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);
  const [prefCity, setPrefCity] = useState('Kolkata');
  const [prefStyle, setPrefStyle] = useState<TravelStyle>('balanced');
  const [prefsSaved, setPrefsSaved] = useState(false);

  useEffect(() => {
    void AsyncStorage.getItem('tripnest_traveller_prefs_v1').then((raw) => {
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as { homeCity?: string; preferredStyle?: TravelStyle };
          if (parsed.homeCity) setPrefCity(parsed.homeCity);
          if (parsed.preferredStyle) setPrefStyle(parsed.preferredStyle);
        } catch {
          // ignore
        }
      } else if (user?.homeCity) {
        setPrefCity(user.homeCity);
      }
    });
  }, [user]);

  const handleSavePrefs = async () => {
    const cleanCity = prefCity.trim() || 'Kolkata';
    await AsyncStorage.setItem(
      'tripnest_traveller_prefs_v1',
      JSON.stringify({ homeCity: cleanCity, preferredStyle: prefStyle })
    );
    const client = getMobileSupabase();
    if (client && isMobileSupabaseConfigured && user) {
      await client
        .from('profiles')
        .update({ home_city: cleanCity, preferred_travel_style: prefStyle })
        .eq('id', user.id);
    }
    setPrefsSaved(true);
    setTimeout(() => setPrefsSaved(false), 2000);
  };

  const handleSubmit = async () => {
    setFeedback(null);
    if (!email.trim()) {
      setFeedback({ type: 'error', text: 'Please enter your email address.' });
      return;
    }

    setBusy(true);
    try {
      const client = getMobileSupabase();
      if (client && isMobileSupabaseConfigured) {
        if (mode === 'signup') {
          const { error } = await client.auth.signUp({
            email: email.trim(),
            password,
            options: { data: { full_name: name.trim() || email.split('@')[0] } },
          });
          if (error) {
            setFeedback({ type: 'error', text: error.message });
            return;
          }
          setFeedback({
            type: 'ok',
            text: 'Account created! Check your email to confirm, then sign in.',
          });
        } else {
          const { error } = await client.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (error) {
            setFeedback({ type: 'error', text: error.message });
            return;
          }
          await refreshRemote();
        }
      } else {
        await signInDemo({
          id: 'mobile-demo-user',
          fullName: name.trim() || email.split('@')[0],
          email: email.trim(),
          preferredTravelStyle: 'balanced',
          preferredBudgetTier: 'moderate',
          homeCity: 'Kolkata',
        });
      }
    } catch (err) {
      Alert.alert('Authentication Error', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'TN';

  return (
    <ScrollView
      style={[styles.container, isDark && { backgroundColor: '#0b1512' }]}
      contentContainerStyle={styles.content}
    >
      {/* Scenic Editorial Hero Header */}
      <View style={styles.hero}>
        <Image
          source={resolveDestinationImage('/images/state-meghalaya.jpg')}
          style={styles.heroImage}
        />
        <View style={styles.heroOverlay} />
        <View style={styles.heroInner}>
          <View style={styles.statusPill}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: backendMode === 'supabase' ? '#34d399' : brandColors.amber },
              ]}
            />
            <Text style={styles.statusText}>
              {backendMode === 'supabase' ? 'Supabase Connected' : 'Local Demo Mode'}
            </Text>
          </View>

          <Text style={styles.heroBrand}>TRIPNEST</Text>
          <Text style={styles.heroHeading}>
            {user ? `Welcome back, ${user.fullName.split(' ')[0]}` : 'Your Eastern India travel hub'}
          </Text>
          <Text style={styles.heroSub}>
            Sync saved itineraries, favourite spots &amp; budget plans across web and Android.
          </Text>
        </View>
      </View>

      {/* Main Card overlapping hero slightly */}
      <View
        style={[
          styles.floatingCard,
          isDark && { backgroundColor: '#11211c', borderColor: '#274239' },
        ]}
      >
        {user ? (
          <>
            <View style={styles.profileRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>{user.fullName}</Text>
                <Text style={styles.userEmail}>{user.email}</Text>
                <Text style={styles.userCity}>Home base: {user.homeCity}</Text>
              </View>
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{savedTrips.length}</Text>
                <Text style={styles.statLbl}>Saved Trips</Text>
              </View>
              <View style={[styles.statBox, { backgroundColor: brandColors.amberSoft }]}>
                <Text style={styles.statNum}>{favouriteSlugs.length}</Text>
                <Text style={styles.statLbl}>Favourites</Text>
              </View>
            </View>

            <Pressable style={styles.outBtn} onPress={() => void signOut()}>
              <Text style={styles.outBtnText}>Sign Out</Text>
            </Pressable>

            <View style={styles.prefBox}>
              <Text style={styles.prefHeading}>Default Traveller Preferences</Text>
              <Text style={styles.prefSub}>
                Saved defaults help pre-fill your starting city and style.
              </Text>
              <TextInput
                value={prefCity}
                onChangeText={setPrefCity}
                placeholder="Starting city (e.g., Delhi, Kolkata)"
                placeholderTextColor="#7b8c85"
                style={[styles.input, { marginTop: 8 }]}
              />
              <View style={styles.styleChips}>
                {(['budget', 'balanced', 'comfort', 'adventure', 'spiritual'] as TravelStyle[]).map(
                  (st) => (
                    <Pressable
                      key={st}
                      onPress={() => setPrefStyle(st)}
                      style={[styles.styleChip, prefStyle === st && styles.styleChipActive]}
                    >
                      <Text
                        style={[
                          styles.styleChipText,
                          prefStyle === st && styles.styleChipTextActive,
                        ]}
                      >
                        {TRAVEL_STYLE_LABELS[st].split(' ')[0]}
                      </Text>
                    </Pressable>
                  )
                )}
              </View>
              <Pressable style={styles.savePrefBtn} onPress={() => void handleSavePrefs()}>
                <Text style={styles.savePrefText}>
                  {prefsSaved ? '✓ Preferences Saved' : 'Save Defaults'}
                </Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <View style={styles.segmentWrap}>
              <Pressable
                style={[styles.segmentBtn, mode === 'signin' && styles.segmentActive]}
                onPress={() => {
                  setMode('signin');
                  setFeedback(null);
                }}
              >
                <Text style={[styles.segmentText, mode === 'signin' && styles.segmentTextActive]}>
                  Sign In
                </Text>
              </Pressable>
              <Pressable
                style={[styles.segmentBtn, mode === 'signup' && styles.segmentActive]}
                onPress={() => {
                  setMode('signup');
                  setFeedback(null);
                }}
              >
                <Text style={[styles.segmentText, mode === 'signup' && styles.segmentTextActive]}>
                  Create Account
                </Text>
              </Pressable>
            </View>

            <Text style={styles.formTitle}>
              {mode === 'signin' ? 'Welcome back' : 'Start exploring'}
            </Text>
            <Text style={styles.formSub}>
              {backendMode === 'supabase'
                ? 'Private trips stay visible only to you with Row Level Security.'
                : 'Preview mode — enter any name & email to test local saving.'}
            </Text>

            {(mode === 'signup' || backendMode === 'demo') && (
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Full Name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g., Arjun Sen"
                  placeholderTextColor="#7b8c85"
                  style={styles.input}
                />
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Email Address</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor="#7b8c85"
                keyboardType="email-address"
                autoCapitalize="none"
                style={styles.input}
              />
            </View>

            {backendMode === 'supabase' && (
              <View style={styles.field}>
                <Text style={styles.fieldLabel}>Password</Text>
                <View style={styles.passwordWrap}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="At least 6 characters"
                    placeholderTextColor="#7b8c85"
                    secureTextEntry={!showPassword}
                    style={[styles.input, { flex: 1, marginTop: 0, borderWidth: 0 }]}
                  />
                  <Pressable
                    onPress={() => setShowPassword((v) => !v)}
                    style={styles.eyeBtn}
                  >
                    <Text style={styles.eyeText}>{showPassword ? 'Hide' : 'Show'}</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {feedback && (
              <View
                style={[
                  styles.feedbackBox,
                  feedback.type === 'ok' ? styles.feedbackOk : styles.feedbackErr,
                ]}
              >
                <Text
                  style={[
                    styles.feedbackText,
                    feedback.type === 'ok' ? { color: brandColors.success } : { color: brandColors.danger },
                  ]}
                >
                  {feedback.text}
                </Text>
              </View>
            )}

            <Pressable
              style={[styles.signBtn, busy && { opacity: 0.7 }]}
              disabled={busy}
              onPress={() => void handleSubmit()}
            >
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.signBtnText}>
                  {mode === 'signin'
                    ? backendMode === 'demo'
                      ? 'Continue in Demo Mode'
                      : 'Sign In to TripNest →'
                    : 'Create Free Account →'}
                </Text>
              )}
            </Pressable>
          </>
        )}
      </View>

      {/* Display Theme Switcher */}
      <View
        style={[
          styles.aboutCard,
          isDark && { backgroundColor: '#11211c', borderColor: '#274239' },
        ]}
      >
        <Text style={[styles.aboutTitle, isDark && { color: '#e6f0eb' }]}>Display Theme</Text>
        <Text style={[styles.aboutDesc, isDark && { color: '#9ab3a8' }]}>
          Switch between Light, Dark, or follow your phone’s system setting.
        </Text>
        <View style={styles.styleChips}>
          {(['light', 'dark', 'system'] as const).map((opt) => (
            <Pressable
              key={opt}
              onPress={() => void setThemeMode(opt)}
              style={[
                styles.styleChip,
                isDark && { backgroundColor: '#172a23', borderColor: '#274239' },
                themeMode === opt && styles.styleChipActive,
              ]}
            >
              <Text
                style={[
                  styles.styleChipText,
                  isDark && { color: '#d4ebe0' },
                  themeMode === opt && styles.styleChipTextActive,
                ]}
              >
                {opt === 'light' ? '☀ Light' : opt === 'dark' ? '🌙 Dark' : '📱 System'}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Feature Highlights Strip */}
      <View style={styles.highlightsRow}>
        <View
          style={[
            styles.highlightChip,
            isDark && { backgroundColor: '#11211c', borderColor: '#274239' },
          ]}
        >
          <Text style={[styles.highlightNum, isDark && { color: '#d4ebe0' }]}>7</Text>
          <Text style={[styles.highlightLbl, isDark && { color: '#9ab3a8' }]}>States</Text>
        </View>
        <View
          style={[
            styles.highlightChip,
            isDark && { backgroundColor: '#11211c', borderColor: '#274239' },
          ]}
        >
          <Text style={[styles.highlightNum, isDark && { color: '#d4ebe0' }]}>32</Text>
          <Text style={[styles.highlightLbl, isDark && { color: '#9ab3a8' }]}>Guides</Text>
        </View>
        <View
          style={[
            styles.highlightChip,
            isDark && { backgroundColor: '#11211c', borderColor: '#274239' },
          ]}
        >
          <Text style={[styles.highlightNum, isDark && { color: '#d4ebe0' }]}>128</Text>
          <Text style={[styles.highlightLbl, isDark && { color: '#9ab3a8' }]}>Attractions</Text>
        </View>
      </View>

      <View
        style={[
          styles.aboutCard,
          isDark && { backgroundColor: '#11211c', borderColor: '#274239' },
        ]}
      >
        <Text style={[styles.aboutTitle, isDark && { color: '#e6f0eb' }]}>About TripNest</Text>
        <Text style={[styles.aboutDesc, isDark && { color: '#9ab3a8' }]}>
          East &amp; North India · West Bengal, Sikkim, Odisha, Meghalaya, Assam, Uttar Pradesh
          &amp; Uttarakhand. Indicative planning estimates only — always verify permits, fares, and
          opening hours with official tourism boards before booking.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: brandColors.sand },
  content: { paddingBottom: 36 },
  hero: { height: 240, position: 'relative', backgroundColor: brandColors.forestDark },
  heroImage: { position: 'absolute', width: '100%', height: '100%', opacity: 0.75 },
  heroOverlay: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(12, 41, 35, 0.62)',
  },
  heroInner: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 20, paddingBottom: 36 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderColor: 'rgba(255,255,255,0.28)',
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
    gap: 6,
  },
  statusDot: { width: 7, height: 7, borderRadius: 99 },
  statusText: { color: '#fff', fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
  heroBrand: { color: brandColors.amber, fontSize: 11, fontWeight: '900', letterSpacing: 1.8 },
  heroHeading: { color: '#fff', fontSize: 25, fontWeight: '900', marginTop: 3 },
  heroSub: { color: brandColors.sand, fontSize: 12, marginTop: 4, lineHeight: 17 },
  floatingCard: {
    marginHorizontal: 16,
    marginTop: -22,
    backgroundColor: '#fff',
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: brandColors.border,
    shadowColor: '#0c2923',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 4,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: brandColors.sage,
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  segmentActive: { backgroundColor: brandColors.forest },
  segmentText: { fontSize: 12, fontWeight: '700', color: brandColors.inkMuted },
  segmentTextActive: { color: '#fff', fontWeight: '800' },
  formTitle: { fontSize: 22, fontWeight: '900', color: brandColors.forest },
  formSub: { fontSize: 12, color: brandColors.inkMuted, marginTop: 3, lineHeight: 17 },
  field: { marginTop: 14 },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: brandColors.forest, marginBottom: 5 },
  input: {
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
    color: brandColors.ink,
    backgroundColor: '#f6f9f7',
  },
  passwordWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 12,
    backgroundColor: '#f6f9f7',
    overflow: 'hidden',
  },
  eyeBtn: { paddingHorizontal: 13, paddingVertical: 10 },
  eyeText: { fontSize: 12, fontWeight: '700', color: brandColors.forest },
  feedbackBox: { marginTop: 12, borderRadius: 10, padding: 10, borderWidth: 1 },
  feedbackErr: { backgroundColor: brandColors.dangerSoft, borderColor: '#eac1ba' },
  feedbackOk: { backgroundColor: brandColors.successSoft, borderColor: '#b7dfd0' },
  feedbackText: { fontSize: 12, fontWeight: '600' },
  signBtn: {
    marginTop: 18,
    backgroundColor: brandColors.forest,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  signBtnText: { color: '#fff', fontWeight: '800', fontSize: 14, letterSpacing: 0.2 },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: brandColors.amber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 20, fontWeight: '900', color: brandColors.forestDark },
  userName: { fontSize: 19, fontWeight: '900', color: brandColors.forest },
  userEmail: { fontSize: 12, color: brandColors.inkMuted, marginTop: 1 },
  userCity: { fontSize: 11, fontWeight: '700', color: brandColors.forestLight, marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  statBox: {
    flex: 1,
    backgroundColor: brandColors.sage,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
  },
  statNum: { fontSize: 22, fontWeight: '900', color: brandColors.forest },
  statLbl: { fontSize: 11, fontWeight: '600', color: brandColors.inkMuted, marginTop: 2 },
  outBtn: {
    marginTop: 16,
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  outBtnText: { color: brandColors.danger, fontWeight: '800', fontSize: 13 },
  highlightsRow: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 16 },
  highlightChip: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  highlightNum: { fontSize: 18, fontWeight: '900', color: brandColors.forest },
  highlightLbl: { fontSize: 10, fontWeight: '700', color: brandColors.inkMuted, marginTop: 1 },
  aboutCard: {
    marginHorizontal: 16,
    marginTop: 14,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  aboutTitle: { fontSize: 14, fontWeight: '800', color: brandColors.forest },
  aboutDesc: { fontSize: 12, color: brandColors.inkMuted, marginTop: 4, lineHeight: 18 },
  prefBox: {
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: brandColors.border,
  },
  prefHeading: { fontSize: 14, fontWeight: '800', color: brandColors.forest },
  prefSub: { fontSize: 11, color: brandColors.inkMuted, marginTop: 2 },
  styleChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  styleChip: {
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: '#fff',
  },
  styleChipActive: { backgroundColor: brandColors.forest, borderColor: brandColors.forest },
  styleChipText: { fontSize: 11, fontWeight: '700', color: brandColors.forest },
  styleChipTextActive: { color: '#fff' },
  savePrefBtn: {
    marginTop: 12,
    backgroundColor: brandColors.amber,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  savePrefText: { color: brandColors.forestDark, fontWeight: '800', fontSize: 13 },
});
