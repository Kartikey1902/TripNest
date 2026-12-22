import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  SEED_CATEGORIES,
  SEED_STATES,
  brandColors,
  filterDestinations,
  formatINR,
  type Destination,
} from '@tripnest/shared';
import { useMobileApp } from '../context/MobileAppContext';
import { resolveDestinationImage } from '../lib/images';

interface Props {
  initialStateCode?: string;
  initialQuery?: string;
  onOpenDestination: (dest: Destination) => void;
}

export function ExploreScreen({ initialStateCode = '', initialQuery = '', onOpenDestination }: Props) {
  const { destinations, favouriteSlugs, toggleFavourite } = useMobileApp();
  const [query, setQuery] = useState(initialQuery);
  const [stateCode, setStateCode] = useState(initialStateCode);
  const [categorySlug, setCategorySlug] = useState('');
  const [hiddenOnly, setHiddenOnly] = useState(false);

  const results = useMemo(
    () =>
      filterDestinations(destinations, {
        query,
        stateCode,
        categorySlug,
        hiddenGemsOnly: hiddenOnly,
      }),
    [destinations, query, stateCode, categorySlug, hiddenOnly]
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Discover Eastern India</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search destinations, caves, beaches..."
          placeholderTextColor={brandColors.inkMuted}
          style={styles.searchInput}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
          <Pressable
            style={[styles.chip, stateCode === '' && styles.chipActive]}
            onPress={() => setStateCode('')}
          >
            <Text style={[styles.chipText, stateCode === '' && styles.chipTextActive]}>All</Text>
          </Pressable>
          {SEED_STATES.map((st) => (
            <Pressable
              key={st.stateCode}
              style={[styles.chip, stateCode === st.stateCode && styles.chipActive]}
              onPress={() => setStateCode(stateCode === st.stateCode ? '' : st.stateCode)}
            >
              <Text
                style={[styles.chipText, stateCode === st.stateCode && styles.chipTextActive]}
              >
                {st.stateName}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips}>
          <Pressable
            style={[styles.catChip, hiddenOnly && styles.gemActive]}
            onPress={() => setHiddenOnly((v) => !v)}
          >
            <Text style={[styles.catText, hiddenOnly && { color: brandColors.forestDark }]}>
              ★ Hidden Gems
            </Text>
          </Pressable>
          {SEED_CATEGORIES.map((cat) => (
            <Pressable
              key={cat.slug}
              style={[styles.catChip, categorySlug === cat.slug && styles.chipActive]}
              onPress={() => setCategorySlug(categorySlug === cat.slug ? '' : cat.slug)}
            >
              <Text
                style={[styles.catText, categorySlug === cat.slug && styles.chipTextActive]}
              >
                {cat.categoryName}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <Text style={styles.count}>{results.length} destination(s)</Text>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>No destinations match your current filters.</Text>
        }
        renderItem={({ item }) => {
          const isFav = favouriteSlugs.includes(item.slug);
          return (
            <Pressable style={styles.card} onPress={() => onOpenDestination(item)}>
              <Image source={resolveDestinationImage(item.coverImage)} style={styles.cardImage} />
              <View style={styles.cardBody}>
                <View style={styles.rowBetween}>
                  <Text style={styles.metaTop}>
                    {item.stateName} · {item.categoryName}
                  </Text>
                  <Pressable onPress={() => void toggleFavourite(item)}>
                    <Text style={{ fontSize: 18, color: isFav ? brandColors.amber : brandColors.inkMuted }}>
                      {isFav ? '♥' : '♡'}
                    </Text>
                  </Pressable>
                </View>
                <Text style={styles.cardTitle}>{item.name}</Text>
                <Text style={styles.cardTag} numberOfLines={2}>
                  {item.tagline}
                </Text>
                <Text style={styles.cardPrice}>
                  {formatINR(item.budgetMin)} – {formatINR(item.budgetMax)} · {item.recommendedDaysMin}–{item.recommendedDaysMax} days
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf9f6' },
  header: { backgroundColor: brandColors.forest, padding: 16, paddingBottom: 12 },
  title: { color: '#fff', fontSize: 22, fontWeight: '800', marginBottom: 10 },
  searchInput: {
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: brandColors.ink,
  },
  chips: { marginTop: 10 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginRight: 8,
  },
  chipActive: { backgroundColor: brandColors.amber },
  chipText: { color: '#fff', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: brandColors.forestDark, fontWeight: '800' },
  catChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    marginRight: 8,
  },
  gemActive: { backgroundColor: brandColors.amber, borderColor: brandColors.amber },
  catText: { color: brandColors.sand, fontSize: 11, fontWeight: '600' },
  list: { padding: 16 },
  count: { fontSize: 12, color: brandColors.inkMuted, marginBottom: 10, fontWeight: '600' },
  empty: { textAlign: 'center', marginTop: 40, color: brandColors.inkMuted, fontSize: 14 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: brandColors.border,
    marginBottom: 14,
  },
  cardImage: { width: '100%', height: 150 },
  cardBody: { padding: 12 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaTop: { fontSize: 11, fontWeight: '700', color: brandColors.amber },
  cardTitle: { fontSize: 18, fontWeight: '800', color: brandColors.forest, marginTop: 2 },
  cardTag: { fontSize: 13, color: brandColors.inkMuted, marginTop: 3 },
  cardPrice: { fontSize: 12, fontWeight: '700', color: brandColors.forest, marginTop: 8 },
});
