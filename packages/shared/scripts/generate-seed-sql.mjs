import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  SEED_CATEGORIES,
  SEED_COUNTRY,
  SEED_DESTINATIONS,
  SEED_STATES,
} from '../src/data/seed.ts';

function sqlStr(value) {
  if (value === undefined || value === null) return 'null';
  return `'${String(value).replace(/'/g, "''")}'`;
}

function sqlTextArray(arr) {
  if (!arr || arr.length === 0) return `'{}'::text[]`;
  const inner = arr.map((item) => `"${String(item).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`).join(',');
  return `'${`{${inner}}`.replace(/'/g, "''")}'::text[]`;
}

function sqlIntArray(arr) {
  if (!arr || arr.length === 0) return `'{}'::integer[]`;
  return `'{${arr.join(',')}}'::integer[]`;
}

const lines = [
  '-- ============================================================================',
  '-- TripNest — Eastern India Curated Seed Data',
  '-- Auto-generated from packages/shared/src/data/seed.ts',
  '-- Safe to re-run (uses ON CONFLICT DO UPDATE / DO NOTHING).',
  '-- ============================================================================',
  '',
  'begin;',
  '',
  '-- 1. Country',
  `insert into public.countries (country_name, country_code)`,
  `values (${sqlStr(SEED_COUNTRY.countryName)}, ${sqlStr(SEED_COUNTRY.countryCode)})`,
  `on conflict (country_code) do update set country_name = excluded.country_name;`,
  '',
  '-- 2. States (Eastern India launch scope)',
];

for (const st of SEED_STATES) {
  lines.push(
    `insert into public.states (country_id, state_name, state_code, region, tagline, description, hero_image)`,
    `select id, ${sqlStr(st.stateName)}, ${sqlStr(st.stateCode)}, ${sqlStr(st.region)}, ${sqlStr(st.tagline)}, ${sqlStr(st.description)}, ${sqlStr(st.heroImage)}`,
    `from public.countries where country_code = 'IN'`,
    `on conflict (country_id, state_code) do update set`,
    `  state_name = excluded.state_name,`,
    `  tagline = excluded.tagline,`,
    `  description = excluded.description,`,
    `  hero_image = excluded.hero_image;`,
    ''
  );
}

lines.push('-- 3. Categories');
for (const cat of SEED_CATEGORIES) {
  lines.push(
    `insert into public.categories (category_name, slug, description)`,
    `values (${sqlStr(cat.categoryName)}, ${sqlStr(cat.slug)}, ${sqlStr(cat.description)})`,
    `on conflict (slug) do update set category_name = excluded.category_name, description = excluded.description;`
  );
}
lines.push('');

lines.push(`-- 4. Destinations (${SEED_DESTINATIONS.length} curated places) & Attractions`);
for (const dest of SEED_DESTINATIONS) {
  lines.push(
    `insert into public.destinations (`,
    `  state_id, category_id, name, slug, tagline, description, best_time, best_months,`,
    `  budget_min, budget_max, recommended_days_min, recommended_days_max,`,
    `  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,`,
    `  official_source_url, last_checked_at, travel_styles, nearest_hub,`,
    `  is_featured, is_hidden_gem, published_status`,
    `)`,
    `select`,
    `  s.id, c.id, ${sqlStr(dest.name)}, ${sqlStr(dest.slug)}, ${sqlStr(dest.tagline)}, ${sqlStr(dest.description)},`,
    `  ${sqlStr(dest.bestTime)}, ${sqlIntArray(dest.bestMonths)},`,
    `  ${dest.budgetMin}, ${dest.budgetMax}, ${dest.recommendedDaysMin}, ${dest.recommendedDaysMax},`,
    `  ${dest.latitude}, ${dest.longitude}, ${sqlStr(dest.coverImage)}, ${sqlStr(dest.coverImageSource)},`,
    `  ${sqlTextArray(dest.travelTips)}, ${sqlStr(dest.permitsInfo)},`,
    `  ${sqlStr(dest.officialSourceUrl)}, ${sqlStr(dest.lastCheckedAt)}::date, ${sqlTextArray(dest.travelStyles)},`,
    `  ${sqlStr(dest.nearestHub)}, ${dest.isFeatured}, ${dest.isHiddenGem}, ${sqlStr(dest.publishedStatus)}`,
    `from public.states s`,
    `join public.categories c on c.slug = ${sqlStr(dest.categorySlug)}`,
    `where s.state_code = ${sqlStr(dest.stateCode)}`,
    `on conflict (slug) do update set`,
    `  tagline = excluded.tagline,`,
    `  description = excluded.description,`,
    `  budget_min = excluded.budget_min,`,
    `  budget_max = excluded.budget_max,`,
    `  cover_image = excluded.cover_image,`,
    `  permits_info = excluded.permits_info,`,
    `  last_checked_at = excluded.last_checked_at,`,
    `  published_status = excluded.published_status;`,
    ''
  );

  lines.push(
    `delete from public.destination_images where destination_id = (select id from public.destinations where slug = ${sqlStr(dest.slug)});`,
    `insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)`,
    `select id, ${sqlStr(dest.coverImage)}, ${sqlStr(`${dest.name}, ${dest.stateName}`)}, 0, ${sqlStr(dest.coverImageSource)}, 'Original TripNest editorial asset — cleared for web & mobile use'`,
    `from public.destinations where slug = ${sqlStr(dest.slug)};`,
    `delete from public.attractions where destination_id = (select id from public.destinations where slug = ${sqlStr(dest.slug)});`
  );

  for (const attr of dest.attractions) {
    lines.push(
      `insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)`,
      `select id, ${sqlStr(attr.name)}, ${sqlStr(attr.description)}, ${sqlStr(attr.category)}, ${attr.visitDurationHours}, ${attr.latitude}, ${attr.longitude}, ${attr.entryFeeEstimate}, ${sqlStr(attr.bestTimeOfDay)}, ${attr.isHiddenGem}`,
      `from public.destinations where slug = ${sqlStr(dest.slug)};`
    );
  }
  lines.push('');
}

lines.push('commit;', '');

const outPath = resolve(process.cwd(), '../../supabase/seed.sql');
writeFileSync(outPath, lines.join('\n'), 'utf-8');
console.log(`Wrote ${SEED_DESTINATIONS.length} destinations to ${outPath}`);
