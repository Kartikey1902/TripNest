import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { brandColors, type Destination } from '@tripnest/shared';
import { MobileAppProvider, useMobileApp } from './src/context/MobileAppContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { ExploreScreen } from './src/screens/ExploreScreen';
import { DestinationDetailScreen } from './src/screens/DestinationDetailScreen';
import { PlannerScreen } from './src/screens/PlannerScreen';
import { TripsScreen } from './src/screens/TripsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { CommunityScreen } from './src/screens/CommunityScreen';

type TabKey = 'home' | 'explore' | 'planner' | 'trips' | 'profile';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const TABS: Array<{
  key: TabKey;
  label: string;
  headerTitle: string;
  activeIcon: IoniconName;
  inactiveIcon: IoniconName;
}> = [
  {
    key: 'home',
    label: 'Home',
    headerTitle: 'Discover',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
  },
  {
    key: 'explore',
    label: 'Explore',
    headerTitle: 'Explore Places',
    activeIcon: 'compass',
    inactiveIcon: 'compass-outline',
  },
  {
    key: 'planner',
    label: 'Planner',
    headerTitle: 'Trip Planner',
    activeIcon: 'sparkles',
    inactiveIcon: 'sparkles-outline',
  },
  {
    key: 'trips',
    label: 'Trips',
    headerTitle: 'Saved Trips',
    activeIcon: 'bookmark',
    inactiveIcon: 'bookmark-outline',
  },
  {
    key: 'profile',
    label: 'Account',
    headerTitle: 'Account',
    activeIcon: 'person-circle',
    inactiveIcon: 'person-circle-outline',
  },
];

function TripNestShell() {
  const { savedTrips, favouriteSlugs, user, backendMode, isDark } = useMobileApp();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [showCommunity, setShowCommunity] = useState(false);
  const [exploreFilterState, setExploreFilterState] = useState('');
  const [exploreQuery, setExploreQuery] = useState('');
  const [plannerSlug, setPlannerSlug] = useState<string | undefined>(undefined);

  const savedBadgeCount = (user ? savedTrips.length : 0) + favouriteSlugs.length;
  const currentTabMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0];

  const openExplore = (stateCode: string, query?: string) => {
    setExploreFilterState(stateCode);
    setExploreQuery(query ?? '');
    setSelectedDest(null);
    setShowCommunity(false);
    setActiveTab('explore');
  };

  const openPlanner = (slug?: string) => {
    setPlannerSlug(slug);
    setSelectedDest(null);
    setShowCommunity(false);
    setActiveTab('planner');
  };

  const goTab = (key: TabKey) => {
    setSelectedDest(null);
    setShowCommunity(false);
    setActiveTab(key);
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, isDark && { backgroundColor: '#0b1512' }]}
      edges={['top', 'bottom']}
    >
      <StatusBar style="light" />

      {/* Clear Top Breadcrumb / Location Bar */}
      <View style={[styles.topBar, isDark && { backgroundColor: '#08120f' }]}>
        {selectedDest ? (
          <Pressable style={styles.breadcrumbBtn} onPress={() => setSelectedDest(null)}>
            <Ionicons name="chevron-back" size={18} color={brandColors.amber} />
            <Text style={styles.breadcrumbParent}>{currentTabMeta.label}</Text>
            <Text style={styles.breadcrumbSlash}>/</Text>
            <Text style={styles.breadcrumbCurrent} numberOfLines={1}>
              {selectedDest.name}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.brandRow}>
            <View style={styles.logoMark}>
              <Ionicons name="compass" size={16} color={brandColors.forestDark} />
            </View>
            <View>
              <Text style={styles.brandText}>TRIPNEST</Text>
            </View>
            <View style={styles.currentPill}>
              <View style={styles.currentDot} />
              <Text style={styles.currentPillText}>{currentTabMeta.headerTitle}</Text>
            </View>
          </View>
        )}

        <Pressable style={styles.accountShortcut} onPress={() => goTab('profile')}>
          <View
            style={[
              styles.connDot,
              { backgroundColor: backendMode === 'supabase' ? '#34d399' : brandColors.amber },
            ]}
          />
          <Text style={styles.accountShortcutText}>
            {user ? user.fullName.split(' ')[0].slice(0, 8) : 'Sign In'}
          </Text>
        </Pressable>
      </View>

      {/* Main Screen Content */}
      <View style={[styles.screenArea, isDark && { backgroundColor: '#0b1512' }]}>
        {selectedDest ? (
          <DestinationDetailScreen
            destination={selectedDest}
            onBack={() => setSelectedDest(null)}
            onPlanTrip={openPlanner}
          />
        ) : showCommunity ? (
          <CommunityScreen
            onBack={() => setShowCommunity(false)}
            onGoToAuth={() => goTab('profile')}
          />
        ) : activeTab === 'home' ? (
          <HomeScreen
            onOpenDestination={setSelectedDest}
            onExploreState={openExplore}
            onOpenPlanner={openPlanner}
            onOpenCommunity={() => setShowCommunity(true)}
          />
        ) : activeTab === 'explore' ? (
          <ExploreScreen
            key={`${exploreFilterState}-${exploreQuery}`}
            initialStateCode={exploreFilterState}
            initialQuery={exploreQuery}
            onOpenDestination={setSelectedDest}
          />
        ) : activeTab === 'planner' ? (
          <PlannerScreen
            key={plannerSlug ?? 'default'}
            initialDestinationSlug={plannerSlug}
            onGoToAuth={() => goTab('profile')}
          />
        ) : activeTab === 'trips' ? (
          <TripsScreen
            onOpenDestination={setSelectedDest}
            onGoToAuth={() => goTab('profile')}
          />
        ) : (
          <ProfileScreen />
        )}
      </View>

      {/* Floating Pill Bottom Navigation Dock */}
      <View style={[styles.tabDock, isDark && { backgroundColor: '#0b1512' }]}>
        <View
          style={[
            styles.tabBar,
            isDark && { backgroundColor: '#12241e', borderColor: '#274239' },
          ]}
        >
          {TABS.map((tab) => {
            const isActive = !selectedDest && activeTab === tab.key;
            const showTripsBadge = tab.key === 'trips' && savedBadgeCount > 0;
            const showSignedInDot = tab.key === 'profile' && Boolean(user);

            return (
              <Pressable
                key={tab.key}
                style={({ pressed }) => [
                  styles.tabItem,
                  isActive && styles.tabItemActive,
                  pressed && !isActive && styles.tabItemPressed,
                ]}
                onPress={() => goTab(tab.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: isActive }}
              >
                {isActive && <View style={styles.activeTopIndicator} />}

                <View style={styles.iconWrap}>
                  <Ionicons
                    name={isActive ? tab.activeIcon : tab.inactiveIcon}
                    size={20}
                    color={isActive ? '#ffffff' : isDark ? '#9ab3a8' : '#586d64'}
                  />
                  {showTripsBadge && (
                    <View style={[styles.badge, isActive && styles.badgeOnActive]}>
                      <Text style={styles.badgeText}>
                        {savedBadgeCount > 9 ? '9+' : savedBadgeCount}
                      </Text>
                    </View>
                  )}
                  {showSignedInDot && <View style={styles.signedInDot} />}
                </View>

                <Text
                  style={[
                    styles.tabLabel,
                    isDark && !isActive && { color: '#9ab3a8' },
                    isActive && styles.tabLabelActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MobileAppProvider>
        <TripNestShell />
      </MobileAppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: brandColors.forestDark },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: brandColors.forestDark,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  logoMark: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: brandColors.amber,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  currentPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderColor: 'rgba(224,154,56,0.45)',
    borderWidth: 1,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginLeft: 2,
  },
  currentDot: { width: 6, height: 6, borderRadius: 99, backgroundColor: brandColors.amber },
  currentPillText: { color: brandColors.sand, fontSize: 11, fontWeight: '800' },
  breadcrumbBtn: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 },
  breadcrumbParent: { color: brandColors.sand, fontSize: 13, fontWeight: '600' },
  breadcrumbSlash: { color: 'rgba(255,255,255,0.4)', marginHorizontal: 6, fontSize: 13 },
  breadcrumbCurrent: { color: '#fff', fontSize: 14, fontWeight: '800', flexShrink: 1 },
  accountShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  connDot: { width: 7, height: 7, borderRadius: 99 },
  accountShortcutText: { color: '#fff', fontSize: 11, fontWeight: '700' },
  screenArea: { flex: 1, backgroundColor: '#faf9f6' },
  tabDock: {
    backgroundColor: '#f1f5f2',
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: brandColors.border,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 5,
    borderWidth: 1,
    borderColor: '#dce5df',
    shadowColor: '#0c2923',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 17,
    position: 'relative',
  },
  tabItemActive: {
    backgroundColor: brandColors.forest,
    shadowColor: '#0c2923',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 4,
  },
  tabItemPressed: {
    backgroundColor: brandColors.sage,
  },
  activeTopIndicator: {
    position: 'absolute',
    top: 3,
    width: 18,
    height: 3,
    borderRadius: 99,
    backgroundColor: brandColors.amber,
  },
  iconWrap: { position: 'relative', marginTop: 1 },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#586d64',
    marginTop: 2,
    letterSpacing: 0.2,
  },
  tabLabelActive: {
    color: '#ffffff',
    fontWeight: '900',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 99,
    backgroundColor: brandColors.amber,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#fff',
  },
  badgeOnActive: {
    borderColor: brandColors.forest,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '900',
    color: brandColors.forestDark,
  },
  signedInDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 8,
    height: 8,
    borderRadius: 99,
    backgroundColor: '#10b981',
    borderWidth: 1.5,
    borderColor: '#fff',
  },
});
