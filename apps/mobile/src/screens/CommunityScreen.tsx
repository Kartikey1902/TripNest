import React, { useEffect, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  SEED_FEEDBACK_POSTS,
  SEED_TRAVEL_VLOGS,
  brandColors,
  detectVideoPlatform,
  type FeedbackPost,
  type TravelVlog,
} from '@tripnest/shared';
import { useMobileApp } from '../context/MobileAppContext';
import { resolveDestinationImage } from '../lib/images';
import { getMobileSupabase, isMobileSupabaseConfigured } from '../lib/supabase';

interface Props {
  onGoToAuth: () => void;
  onBack: () => void;
}

export function CommunityScreen({ onGoToAuth, onBack }: Props) {
  const { user, destinations } = useMobileApp();
  const [tab, setTab] = useState<'feedback' | 'vlogs'>('feedback');
  const [feedback, setFeedback] = useState<FeedbackPost[]>(SEED_FEEDBACK_POSTS);
  const [vlogs, setVlogs] = useState<TravelVlog[]>(SEED_TRAVEL_VLOGS);
  const [showForm, setShowForm] = useState(false);

  const [destSlug, setDestSlug] = useState('darjeeling');
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    const loadRemote = async () => {
      const client = getMobileSupabase();
      if (!client || !isMobileSupabaseConfigured) return;

      const { data: fbRows } = await client
        .from('feedback_posts')
        .select('*')
        .order('created_at', { ascending: false });
      if (fbRows && fbRows.length > 0) {
        setFeedback([
          ...fbRows.map((r) => ({
            id: String(r.id),
            authorName: String(r.author_name),
            destinationSlug: String(r.destination_slug),
            destinationName: String(r.destination_name),
            rating: Number(r.rating),
            title: String(r.title),
            message: String(r.message),
            tripMonth: r.trip_month ? String(r.trip_month) : undefined,
            createdAt: String(r.created_at),
          })),
          ...SEED_FEEDBACK_POSTS,
        ]);
      }

      const { data: vlRows } = await client
        .from('travel_vlogs')
        .select('*')
        .order('created_at', { ascending: false });
      if (vlRows && vlRows.length > 0) {
        setVlogs([
          ...vlRows.map((r) => ({
            id: String(r.id),
            creatorName: String(r.creator_name),
            destinationSlug: String(r.destination_slug),
            destinationName: String(r.destination_name),
            title: String(r.title),
            description: String(r.description),
            videoUrl: String(r.video_url),
            platform: (r.platform as TravelVlog['platform']) ?? 'youtube',
            durationLabel: String(r.duration_label ?? '4:30'),
            thumbnailUrl: String(r.thumbnail_url ?? '/images/hero-eastern-india.jpg'),
            likesCount: Number(r.likes_count ?? 0),
            createdAt: String(r.created_at),
          })),
          ...SEED_TRAVEL_VLOGS,
        ]);
      }
    };
    void loadRemote();
  }, []);

  const submitPost = async () => {
    setStatusMsg('');
    if (!user) {
      onGoToAuth();
      return;
    }
    const dest = destinations.find((d) => d.slug === destSlug) ?? destinations[0];
    if (!title.trim()) {
      setStatusMsg('Please enter a title.');
      return;
    }

    const client = getMobileSupabase();
    if (tab === 'feedback') {
      if (!body.trim()) {
        setStatusMsg('Please write your feedback message.');
        return;
      }
      const post: FeedbackPost = {
        id: `fb-${Date.now()}`,
        userId: user.id,
        authorName: user.fullName,
        destinationSlug: dest.slug,
        destinationName: dest.name,
        rating,
        title: title.trim(),
        message: body.trim(),
        tripMonth: 'Dec 2026',
        createdAt: new Date().toISOString(),
      };
      if (client && isMobileSupabaseConfigured) {
        await client.from('feedback_posts').insert({
          user_id: user.id,
          author_name: post.authorName,
          destination_slug: post.destinationSlug,
          destination_name: post.destinationName,
          rating: post.rating,
          title: post.title,
          message: post.message,
          trip_month: post.tripMonth ?? null,
          status: 'published',
        });
      }
      setFeedback((prev) => [post, ...prev]);
    } else {
      if (!videoUrl.trim()) {
        setStatusMsg('Please paste a YouTube or Instagram link.');
        return;
      }
      const vlog: TravelVlog = {
        id: `vlog-${Date.now()}`,
        userId: user.id,
        creatorName: user.fullName,
        destinationSlug: dest.slug,
        destinationName: dest.name,
        title: title.trim(),
        description: body.trim() || `Traveller vlog featuring ${dest.name}.`,
        videoUrl: videoUrl.trim(),
        platform: detectVideoPlatform(videoUrl),
        durationLabel: '5:00',
        thumbnailUrl: dest.coverImage,
        likesCount: 1,
        createdAt: new Date().toISOString(),
      };
      if (client && isMobileSupabaseConfigured) {
        await client.from('travel_vlogs').insert({
          user_id: user.id,
          creator_name: vlog.creatorName,
          destination_slug: vlog.destinationSlug,
          destination_name: vlog.destinationName,
          title: vlog.title,
          description: vlog.description,
          video_url: vlog.videoUrl,
          platform: vlog.platform,
          duration_label: vlog.durationLabel,
          thumbnail_url: vlog.thumbnailUrl,
          likes_count: 1,
          status: 'published',
        });
      }
      setVlogs((prev) => [vlog, ...prev]);
    }

    setTitle('');
    setBody('');
    setVideoUrl('');
    setShowForm(false);
    setStatusMsg('Published! Thank you for contributing.');
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Pressable onPress={onBack} style={styles.backPill}>
          <Text style={styles.backText}>← Back to Home</Text>
        </Pressable>
        <Text style={styles.title}>Feedback &amp; Travel Vlogs</Text>
        <Text style={styles.subtitle}>Real traveller stories &amp; videos from across India.</Text>

        <View style={styles.segRow}>
          <Pressable
            style={[styles.segBtn, tab === 'feedback' && styles.segActive]}
            onPress={() => {
              setTab('feedback');
              setShowForm(false);
            }}
          >
            <Text style={[styles.segText, tab === 'feedback' && { color: brandColors.forestDark }]}>
              ★ Feedback ({feedback.length})
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, tab === 'vlogs' && styles.segActive]}
            onPress={() => {
              setTab('vlogs');
              setShowForm(false);
            }}
          >
            <Text style={[styles.segText, tab === 'vlogs' && { color: brandColors.forestDark }]}>
              ▶ Vlogs ({vlogs.length})
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.actionWrap}>
        <Pressable
          style={styles.addBtn}
          onPress={() => {
            if (!user) {
              onGoToAuth();
              return;
            }
            setShowForm((v) => !v);
          }}
        >
          <Text style={styles.addBtnText}>
            {user
              ? showForm
                ? 'Close Form'
                : tab === 'feedback'
                  ? '+ Write Feedback'
                  : '+ Share a Vlog'
              : '🔒 Sign in to post feedback or vlogs'}
          </Text>
        </Pressable>
      </View>

      {statusMsg ? <Text style={styles.notice}>{statusMsg}</Text> : null}

      {showForm && user && (
        <View style={styles.formCard}>
          <Text style={styles.label}>Destination</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {destinations.slice(0, 12).map((d) => (
              <Pressable
                key={d.slug}
                onPress={() => setDestSlug(d.slug)}
                style={[styles.chip, destSlug === d.slug && styles.chipActive]}
              >
                <Text style={[styles.chipText, destSlug === d.slug && { color: '#fff' }]}>
                  {d.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {tab === 'feedback' ? (
            <View style={styles.starsRow}>
              <Text style={styles.label}>Rating:</Text>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => setRating(n)}>
                  <Text style={{ fontSize: 22, color: n <= rating ? brandColors.amber : '#cbd5cf' }}>
                    ★
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <TextInput
              value={videoUrl}
              onChangeText={setVideoUrl}
              placeholder="YouTube or Instagram URL"
              style={styles.input}
            />
          )}

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={tab === 'feedback' ? 'Short review headline' : 'Vlog title'}
            style={styles.input}
          />
          <TextInput
            value={body}
            onChangeText={setBody}
            placeholder={tab === 'feedback' ? 'Share your experience & tips...' : 'Short description...'}
            multiline
            style={[styles.input, { minHeight: 72, textAlignVertical: 'top' }]}
          />
          <Pressable style={styles.submitBtn} onPress={() => void submitPost()}>
            <Text style={styles.submitText}>
              {tab === 'feedback' ? 'Publish Feedback' : 'Post Vlog'}
            </Text>
          </Pressable>
        </View>
      )}

      <View style={styles.list}>
        {tab === 'feedback'
          ? feedback.map((fb) => (
              <View key={fb.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.author}>{fb.authorName}</Text>
                  <Text style={styles.stars}>{'★'.repeat(fb.rating)}</Text>
                </View>
                <Text style={styles.destPill}>{fb.destinationName}</Text>
                <Text style={styles.cardTitle}>{fb.title}</Text>
                <Text style={styles.cardBody}>{fb.message}</Text>
                {fb.tripMonth && <Text style={styles.meta}>Trip: {fb.tripMonth}</Text>}
              </View>
            ))
          : vlogs.map((vlog) => (
              <Pressable
                key={vlog.id}
                style={styles.vlogCard}
                onPress={() => void Linking.openURL(vlog.videoUrl)}
              >
                <View style={styles.thumbWrap}>
                  <Image source={resolveDestinationImage(vlog.thumbnailUrl)} style={styles.thumb} />
                  <View style={styles.playOverlay}>
                    <Text style={styles.playIcon}>▶</Text>
                  </View>
                  <Text style={styles.durationBadge}>{vlog.durationLabel}</Text>
                </View>
                <View style={{ padding: 12 }}>
                  <Text style={styles.destPill}>
                    {vlog.destinationName} · {vlog.platform.toUpperCase()}
                  </Text>
                  <Text style={styles.cardTitle}>{vlog.title}</Text>
                  <Text style={styles.cardBody}>{vlog.description}</Text>
                  <Text style={styles.meta}>By {vlog.creatorName} · Tap to watch ↗</Text>
                </View>
              </Pressable>
            ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf9f6' },
  content: { paddingBottom: 32 },
  header: { backgroundColor: brandColors.forest, padding: 16 },
  backPill: { alignSelf: 'flex-start', marginBottom: 8 },
  backText: { color: brandColors.amber, fontSize: 12, fontWeight: '800' },
  title: { color: '#fff', fontSize: 22, fontWeight: '900' },
  subtitle: { color: brandColors.sand, fontSize: 12, marginTop: 2 },
  segRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  segBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 12,
    paddingVertical: 9,
    alignItems: 'center',
  },
  segActive: { backgroundColor: brandColors.amber },
  segText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  actionWrap: { paddingHorizontal: 16, marginTop: 12 },
  addBtn: {
    backgroundColor: brandColors.forest,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  addBtnText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  notice: { marginHorizontal: 16, marginTop: 8, fontSize: 12, fontWeight: '700', color: brandColors.success },
  formCard: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: brandColors.border,
  },
  label: { fontSize: 12, fontWeight: '700', color: brandColors.forest, marginBottom: 6 },
  chip: {
    backgroundColor: brandColors.sage,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 99,
    marginRight: 6,
    marginBottom: 8,
  },
  chipActive: { backgroundColor: brandColors.forest },
  chipText: { fontSize: 11, fontWeight: '700', color: brandColors.forest },
  starsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 4 },
  input: {
    borderWidth: 1,
    borderColor: brandColors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    marginTop: 8,
    backgroundColor: '#faf9f6',
    color: brandColors.ink,
  },
  submitBtn: {
    marginTop: 12,
    backgroundColor: brandColors.amber,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  submitText: { color: brandColors.forestDark, fontWeight: '900', fontSize: 13 },
  list: { padding: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: brandColors.border,
    marginBottom: 12,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  author: { fontSize: 14, fontWeight: '800', color: brandColors.forest },
  stars: { color: brandColors.amber, fontSize: 13 },
  destPill: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: brandColors.sage,
    color: brandColors.forest,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 99,
    overflow: 'hidden',
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: brandColors.forest, marginTop: 6 },
  cardBody: { fontSize: 12, color: brandColors.inkMuted, marginTop: 3, lineHeight: 18 },
  meta: { fontSize: 11, fontWeight: '700', color: brandColors.forestLight, marginTop: 6 },
  vlogCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: brandColors.border,
    marginBottom: 14,
  },
  thumbWrap: { height: 160, position: 'relative', backgroundColor: brandColors.forestDark },
  thumb: { width: '100%', height: '100%', opacity: 0.85 },
  playOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playIcon: {
    backgroundColor: brandColors.amber,
    color: brandColors.forestDark,
    fontSize: 18,
    fontWeight: '900',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 99,
    overflow: 'hidden',
  },
  durationBadge: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    backgroundColor: 'rgba(0,0,0,0.72)',
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
  },
});
