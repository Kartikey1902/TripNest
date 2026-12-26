-- ============================================================================
-- TripNest — Eastern India Curated Seed Data
-- Auto-generated from packages/shared/src/data/seed.ts
-- Safe to re-run (uses ON CONFLICT DO UPDATE / DO NOTHING).
-- ============================================================================

begin;

-- 1. Country
insert into public.countries (country_name, country_code)
values ('India', 'IN')
on conflict (country_code) do update set country_name = excluded.country_name;

-- 2. States (Eastern India launch scope)
insert into public.states (country_id, state_name, state_code, region, tagline, description, hero_image)
select id, 'West Bengal', 'WB', 'Eastern India', 'Tea hills, mangrove deltas & colonial heritage', 'From the misty slopes of Darjeeling and Kalimpong to Kolkata’s cultural boulevards, Bay of Bengal beaches, and the Sundarbans biosphere.', '/images/state-west-bengal.jpg'
from public.countries where country_code = 'IN'
on conflict (country_id, state_code) do update set
  state_name = excluded.state_name,
  tagline = excluded.tagline,
  description = excluded.description,
  hero_image = excluded.hero_image;

insert into public.states (country_id, state_name, state_code, region, tagline, description, hero_image)
select id, 'Sikkim', 'SK', 'Eastern India', 'Monasteries, alpine valleys & Kanchenjunga sunrises', 'India’s clean, peaceful Himalayan state offering high-altitude lakes, Buddhist monasteries, rhododendron sanctuaries, and snow-draped vistas.', '/images/state-sikkim.jpg'
from public.countries where country_code = 'IN'
on conflict (country_id, state_code) do update set
  state_name = excluded.state_name,
  tagline = excluded.tagline,
  description = excluded.description,
  hero_image = excluded.hero_image;

insert into public.states (country_id, state_name, state_code, region, tagline, description, hero_image)
select id, 'Odisha', 'OD', 'Eastern India', 'Sacred Kalinga architecture & serene golden coastlines', 'Known as India’s best-kept secret: ancient carved temples of Puri, Konark and Bhubaneswar paired with Asia’s largest brackish lagoon at Chilika.', '/images/state-odisha.jpg'
from public.countries where country_code = 'IN'
on conflict (country_id, state_code) do update set
  state_name = excluded.state_name,
  tagline = excluded.tagline,
  description = excluded.description,
  hero_image = excluded.hero_image;

insert into public.states (country_id, state_name, state_code, region, tagline, description, hero_image)
select id, 'Meghalaya', 'ML', 'Eastern India', 'Cloud-kissed cliffs, living root bridges & emerald rivers', 'The Abode of Clouds delivers dramatic waterfalls in Cherrapunji, glass-clear waters in Dawki, Asia’s cleanest village Mawlynnong, and lively Shillong.', '/images/state-meghalaya.jpg'
from public.countries where country_code = 'IN'
on conflict (country_id, state_code) do update set
  state_name = excluded.state_name,
  tagline = excluded.tagline,
  description = excluded.description,
  hero_image = excluded.hero_image;

insert into public.states (country_id, state_name, state_code, region, tagline, description, hero_image)
select id, 'Assam', 'AS', 'Eastern India', 'Wild floodplains, river islands & timeless tea culture', 'Gateway to Northeast India featuring the Brahmaputra plains, Kaziranga’s one-horned rhinos, Majuli’s neo-Vaishnavite satras, and misty Haflong hills.', '/images/state-assam.jpg'
from public.countries where country_code = 'IN'
on conflict (country_id, state_code) do update set
  state_name = excluded.state_name,
  tagline = excluded.tagline,
  description = excluded.description,
  hero_image = excluded.hero_image;

insert into public.states (country_id, state_name, state_code, region, tagline, description, hero_image)
select id, 'Uttar Pradesh', 'UP', 'North India', 'Timeless Mughal wonders, sacred Ganga ghats & Nawabi heritage', 'Home to the iconic Taj Mahal in Agra, spiritual ghats of Varanasi and Ayodhya, Mathura–Vrindavan temple trails, and Lucknow’s culinary heritage.', '/images/dest-agra.jpg'
from public.countries where country_code = 'IN'
on conflict (country_id, state_code) do update set
  state_name = excluded.state_name,
  tagline = excluded.tagline,
  description = excluded.description,
  hero_image = excluded.hero_image;

insert into public.states (country_id, state_name, state_code, region, tagline, description, hero_image)
select id, 'Uttarakhand', 'UK', 'North India', 'Himalayan lakes, yoga river towns & pine-draped ridges', 'Devbhoomi unites sacred Haridwar and Rishikesh along the Ganga with classic hill retreats in Nainital and Mussoorie plus Jim Corbett wildlife safaris.', '/images/dest-rishikesh.jpg'
from public.countries where country_code = 'IN'
on conflict (country_id, state_code) do update set
  state_name = excluded.state_name,
  tagline = excluded.tagline,
  description = excluded.description,
  hero_image = excluded.hero_image;

-- 3. Categories
insert into public.categories (category_name, slug, description)
values ('Hill Stations', 'hill-stations', 'Misty mountain towns, tea estates, viewpoints, and cool retreats.')
on conflict (slug) do update set category_name = excluded.category_name, description = excluded.description;
insert into public.categories (category_name, slug, description)
values ('Beaches & Coast', 'beaches-coast', 'Relaxed shorelines, fishing villages, and Bay of Bengal sunsets.')
on conflict (slug) do update set category_name = excluded.category_name, description = excluded.description;
insert into public.categories (category_name, slug, description)
values ('Heritage & Culture', 'heritage-culture', 'Historic cities, colonial architecture, temples, and living crafts.')
on conflict (slug) do update set category_name = excluded.category_name, description = excluded.description;
insert into public.categories (category_name, slug, description)
values ('Nature & Wildlife', 'nature-wildlife', 'National parks, mangrove reserves, lagoons, and birding sanctuaries.')
on conflict (slug) do update set category_name = excluded.category_name, description = excluded.description;
insert into public.categories (category_name, slug, description)
values ('Waterfalls & Valleys', 'waterfalls-valleys', 'Cascading falls, alpine valleys, caves, and crystal-clear rivers.')
on conflict (slug) do update set category_name = excluded.category_name, description = excluded.description;
insert into public.categories (category_name, slug, description)
values ('Spiritual', 'spiritual', 'Monasteries, pilgrimage towns, and sacred temple circuits.')
on conflict (slug) do update set category_name = excluded.category_name, description = excluded.description;
insert into public.categories (category_name, slug, description)
values ('Islands & Riverine', 'islands-riverine', 'River islands, backwaters, and slow cultural landscapes.')
on conflict (slug) do update set category_name = excluded.category_name, description = excluded.description;

-- 4. Destinations (32 curated places) & Attractions
insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Kolkata', 'kolkata', 'India’s cultural capital of literature, heritage & street food', 'Kolkata blends grand colonial-era monuments, centuries-old ghats along the Hooghly, vibrant book alleys, and some of India’s most beloved culinary traditions. It also serves as the ideal launchpad for Eastern India.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  5500, 14000, 2, 4,
  22.5726, 88.3639, '/images/dest-kolkata.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Use the Kolkata Metro to skip rush-hour traffic between North and South Kolkata.","Start heritage walks before 8:00 AM for softer light and quieter streets.","Try authentic mishti doi, puchka, and kathi rolls from well-known busy stalls."}'::text[], null,
  'https://www.wbtourism.gov.in/', '2026-12-15'::date, '{"heritage","budget","balanced","weekend","comfort"}'::text[],
  'Netaji Subhas Chandra Bose Airport (CCU) / Howrah Junction', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'heritage-culture'
where s.state_code = 'WB'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'kolkata');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-kolkata.jpg', 'Kolkata, West Bengal', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'kolkata';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'kolkata');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Victoria Memorial & Gardens', 'Iconic white Makrana marble monument housing colonial-era galleries framed by sprawling gardens.', 'Heritage', 2.5, 22.5448, 88.3426, 50, 'evening', false
from public.destinations where slug = 'kolkata';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Howrah Bridge & Mullick Ghat Flower Market', 'Dawn photography walk beneath the iconic cantilever bridge amidst one of Asia’s largest flower markets.', 'Culture', 2, 22.5851, 88.3468, 0, 'morning', false
from public.destinations where slug = 'kolkata';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'College Street & Indian Coffee House', 'Historic mile-long book market paired with Kolkata’s iconic intellectuals’ café.', 'Culture', 2, 22.5768, 88.3636, 0, 'afternoon', true
from public.destinations where slug = 'kolkata';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Prinsep Ghat Sunset Boat Ride', 'Peaceful evening wooden boat ride on the Hooghly overlooking the Vidyasagar Setu.', 'Leisure', 1.5, 22.5566, 88.3324, 250, 'evening', false
from public.destinations where slug = 'kolkata';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Darjeeling', 'darjeeling', 'Emerald tea slopes, toy train charm & golden Kanchenjunga mornings', 'Perched at 2,042 metres, Darjeeling is celebrated for world-famous first-flush teas, the UNESCO-listed Himalayan Railway, vibrant Tibetan monasteries, and sweeping sunrise views over Mount Kanchenjunga.',
  'March to May & October to December', '{3,4,5,10,11,12}'::integer[],
  8000, 22000, 3, 5,
  27.041, 88.2663, '/images/state-west-bengal.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Book Darjeeling Himalayan Railway joy-ride tickets in advance during peak seasons.","Leave for Tiger Hill around 4:00 AM with warm layers even in autumn.","Shared jeeps from Siliguri/NJP cost far less than private cabs for solo or budget travellers."}'::text[], null,
  'https://www.wbtourism.gov.in/', '2026-12-15'::date, '{"nature","balanced","comfort","heritage","budget"}'::text[],
  'Bagdogra Airport (IXB) / New Jalpaiguri (NJP)', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'hill-stations'
where s.state_code = 'WB'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'darjeeling');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/state-west-bengal.jpg', 'Darjeeling, West Bengal', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'darjeeling';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'darjeeling');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Tiger Hill Sunrise Point', 'Famed ridge viewpoint for first light hitting Mount Kanchenjunga and, on clear days, Everest.', 'Viewpoint', 2.5, 26.9951, 88.2845, 40, 'morning', false
from public.destinations where slug = 'darjeeling';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Happy Valley Tea Estate', 'Walk through heritage tea slopes and learn how orthodox Darjeeling tea is processed.', 'Experience', 2, 27.0537, 88.2584, 150, 'morning', false
from public.destinations where slug = 'darjeeling';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Batasia Loop & Ghoom Monastery', 'Spiral railway loop framing mountain views paired with one of Darjeeling’s oldest Tibetan monasteries.', 'Heritage', 2, 27.0156, 88.2485, 50, 'afternoon', false
from public.destinations where slug = 'darjeeling';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Peace Pagoda & Mall Road Promenade', 'Serene hillside stupa followed by an unhurried evening stroll and café stop at Chowrasta.', 'Culture', 2.5, 27.0285, 88.2583, 0, 'evening', true
from public.destinations where slug = 'darjeeling';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Kalimpong', 'kalimpong', 'Quiet ridge town of orchids, monasteries & sweeping Teesta valleys', 'Quieter and warmer than Darjeeling, Kalimpong invites slow travellers with panoramic ridge viewpoints, flower nurseries, Tibetan handicrafts, and easy access to offbeat villages like Lava and Lolegaon.',
  'March to May & October to December', '{3,4,5,10,11,12}'::integer[],
  7000, 16500, 2, 4,
  27.0594, 88.4695, '/images/dest-kalimpong.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Combine Kalimpong with Darjeeling or Gangtok to optimise highway transfer costs.","Visit local cheese dairies and bakeries around the main bazaar."}'::text[], null,
  'https://www.wbtourism.gov.in/', '2026-12-15'::date, '{"nature","budget","balanced","weekend"}'::text[],
  'Bagdogra Airport (IXB) / NJP Railway Station', false, true, 'published'
from public.states s
join public.categories c on c.slug = 'hill-stations'
where s.state_code = 'WB'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'kalimpong');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-kalimpong.jpg', 'Kalimpong, West Bengal', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'kalimpong';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'kalimpong');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Deolo Hill Viewpoint', 'Highest point in Kalimpong with sweeping views of the Teesta valley and surrounding snow peaks.', 'Viewpoint', 2, 27.0875, 88.4981, 30, 'morning', false
from public.destinations where slug = 'kalimpong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Zang Dhok Palri Phodang Monastery', 'Peaceful hilltop monastery adorned with intricate wall paintings and rare Tibetan texts.', 'Spiritual', 1.5, 27.0436, 88.4586, 0, 'afternoon', false
from public.destinations where slug = 'kalimpong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Pine View Cactus & Orchid Nursery', 'Terraced botanical collection showcasing hundreds of cacti and Himalayan orchids.', 'Nature', 1.5, 27.0681, 88.4773, 50, 'afternoon', true
from public.destinations where slug = 'kalimpong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Morgan House & Haat Bazaar', 'Historic British-era stone mansion followed by a lively evening browse at the local market.', 'Heritage', 1.5, 27.0457, 88.4648, 0, 'evening', true
from public.destinations where slug = 'kalimpong';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Digha', 'digha', 'Easy coastal weekend getaway along the Bay of Bengal', 'One of Eastern India’s most accessible seaside towns, Digha pairs broad sandy beaches, casuarina groves, fresh coastal seafood, and family-friendly promenades just a few hours from Kolkata.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  3800, 9500, 2, 3,
  21.6266, 87.5074, '/images/dest-digha.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Take the morning train from Howrah for the smoothest and most budget-friendly arrival.","Stay near New Digha for calmer shorelines compared to Old Digha."}'::text[], null,
  'https://www.wbtourism.gov.in/', '2026-12-15'::date, '{"weekend","budget","balanced"}'::text[],
  'Digha Flag Station / Howrah (185 km)', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'beaches-coast'
where s.state_code = 'WB'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'digha');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-digha.jpg', 'Digha, West Bengal', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'digha';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'digha');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'New Digha Beach Promenade', 'Wide gently sloping coastline ideal for sunrise walks and breezy evenings.', 'Beach', 2.5, 21.6213, 87.5008, 0, 'morning', false
from public.destinations where slug = 'digha';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Udaipur Beach Border Walk', 'Quieter stretch right on the West Bengal–Odisha border shaded by casuarina pines.', 'Beach', 2, 21.6132, 87.4848, 0, 'afternoon', true
from public.destinations where slug = 'digha';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Marine Aquarium & Regional Centre', 'Coastal biodiversity exhibit operated by the Zoological Survey of India.', 'Education', 1.5, 21.6279, 87.5159, 40, 'afternoon', false
from public.destinations where slug = 'digha';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Shankarpur Fishing Harbour Sunset', 'Scenic working harbour with golden twilight reflections and fresh catch markets.', 'Culture', 2, 21.6352, 87.5754, 0, 'evening', true
from public.destinations where slug = 'digha';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Mandarmani', 'mandarmani', 'Long tranquil shoreline built for unhurried sunsets & stays', 'Known for its peaceful expanse of compacted sand, red crab colonies, and laid-back sea-facing resorts, Mandarmani is a favourite escape for couples, families, and weekend road-trippers from Kolkata.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  5000, 13500, 2, 3,
  21.6648, 87.7044, '/images/dest-mandarmani.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Avoid driving directly onto the soft intertidal sand; follow local coastal regulations.","Pre-book weekend stays during December–January holiday surges."}'::text[], null,
  'https://www.wbtourism.gov.in/', '2026-12-15'::date, '{"weekend","comfort","balanced"}'::text[],
  'Contai Railway Station / Kolkata (175 km)', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'beaches-coast'
where s.state_code = 'WB'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'mandarmani');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-mandarmani.jpg', 'Mandarmani, West Bengal', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'mandarmani';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'mandarmani');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Mandarmani Main Shoreline Walk', 'Uninterrupted morning stroll watching tiny red crabs scurry across the wet tidal flats.', 'Beach', 2.5, 21.6661, 87.7082, 0, 'morning', false
from public.destinations where slug = 'mandarmani';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Mohana River Estuary', 'Quiet confluence where the coastal creek empties into the Bay of Bengal amid dunes.', 'Nature', 2, 21.6789, 87.7412, 0, 'afternoon', true
from public.destinations where slug = 'mandarmani';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Tajpur Casuarina Cove', 'Shaded pine-fringed shoreline nearby offering quiet photography and hammocks.', 'Beach', 2, 21.6443, 87.6197, 0, 'evening', true
from public.destinations where slug = 'mandarmani';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Local Coastal Fish Market & Sunset', 'Experience evening coastal life and watch fishing boats return along the horizon.', 'Culture', 1.5, 21.6612, 87.6941, 0, 'evening', false
from public.destinations where slug = 'mandarmani';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Sundarbans', 'sundarbans', 'World’s largest mangrove delta, tidal creeks & wildlife safaris', 'A UNESCO World Heritage biosphere reserve shared with Bangladesh, the Sundarbans is a mesmerizing labyrinth of tidal rivers, dense mangrove islands, birdlife, estuarine crocodiles, and the elusive Royal Bengal tiger.',
  'November to February', '{11,12,1,2}'::integer[],
  7500, 18000, 2, 3,
  21.9497, 88.8981, '/images/dest-sundarbans.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Choose licensed boat operators that include official forest entry permits and a registered guide.","Carry binoculars, sun protection, and a reusable water bottle; minimise plastic inside the delta."}'::text[], 'Official Sundarbans Tiger Reserve boat and visitor permits are mandatory and issued via authorised forest offices (Godkhali/Sajnekhali). Carry valid government photo ID.',
  'https://www.sundarbantigerreserve.org/', '2026-12-15'::date, '{"nature","adventure","balanced","weekend"}'::text[],
  'Canning / Godkhali Jetty (from Kolkata ~105 km)', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'nature-wildlife'
where s.state_code = 'WB'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'sundarbans');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-sundarbans.jpg', 'Sundarbans, West Bengal', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'sundarbans';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'sundarbans');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Sajnekhali Watchtower & Museum', 'Permit checkpoint housing the Mangrove Interpretation Centre and bird-watching deck.', 'Wildlife', 2, 22.126, 88.8294, 150, 'morning', false
from public.destinations where slug = 'sundarbans';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Sudhanyakhali Watchtower', 'One of the prime watchtowers overlooking a sweet-water pond frequented by spotted deer and wild boar.', 'Wildlife', 2, 22.1045, 88.8035, 100, 'afternoon', false
from public.destinations where slug = 'sundarbans';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Dobanki Canopy Walk', 'Elevated netted boardwalk threading through thick mangrove vegetation above deer territory.', 'Nature', 2, 22.0085, 88.7544, 120, 'afternoon', true
from public.destinations where slug = 'sundarbans';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Pirkhali Tidal Creek Cruise', 'Slow motor-launch glide past narrow mangrove channels glowing at sunset.', 'Experience', 2.5, 22.057, 88.8595, 500, 'evening', true
from public.destinations where slug = 'sundarbans';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Gangtok', 'gangtok', 'Clean Himalayan capital blending monasteries, cafés & mountain views', 'Set along a scenic mountain ridge, Gangtok pairs spotlessly clean pedestrian boulevards, centuries-old Buddhist monasteries, cable car panoramas, and day trips to glacial alpine lakes.',
  'March to May & October to December', '{3,4,5,10,11,12}'::integer[],
  10500, 26000, 3, 5,
  27.3389, 88.6065, '/images/state-sikkim.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Carry passport-size photos and Voter ID/Passport/Driving Licence for Tsomgo Lake permits.","Wear sturdy walking shoes — Gangtok’s stairs and hillsides are best explored on foot."}'::text[], 'Protected Area Permit (PAP) is required for Tsomgo Lake, Baba Mandir, and Nathula Pass via registered tour operators or official Sikkim Tourism channels.',
  'https://www.sikkimtourism.gov.in/', '2026-12-15'::date, '{"nature","balanced","comfort","spiritual","adventure"}'::text[],
  'Pakyong (PYG) / Bagdogra (IXB) / NJP Station', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'hill-stations'
where s.state_code = 'SK'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'gangtok');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/state-sikkim.jpg', 'Gangtok, Sikkim', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'gangtok';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'gangtok');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Tsomgo (Changu) Glacial Lake', 'High-altitude lake at 3,753 metres encircled by steep snow-dusted cliffs and alpine blooms.', 'Nature', 4, 27.3742, 88.7618, 100, 'morning', false
from public.destinations where slug = 'gangtok';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Rumtek Monastery', 'Expansive hilltop Tibetan Buddhist monastery famed for golden stupas and serene courtyards.', 'Spiritual', 2.5, 27.2886, 88.5618, 0, 'afternoon', false
from public.destinations where slug = 'gangtok';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Namgyal Institute of Tibetology & Ropeway', 'Rare Himalayan manuscript museum paired with a scenic cable car ride above the ridge.', 'Culture', 2, 27.3156, 88.6048, 140, 'afternoon', false
from public.destinations where slug = 'gangtok';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'MG Marg Evening Walk', 'Vehicle-free town square glowing with warm lights, bakeries, and local Sikkimese eateries.', 'Leisure', 2, 27.3292, 88.6132, 0, 'evening', false
from public.destinations where slug = 'gangtok';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Pelling', 'pelling', 'Front-row views of Kanchenjunga, skywalks & ancient ruins', 'Tucked in West Sikkim, Pelling delivers some of the closest unobstructed views of Mount Kanchenjunga, dramatic glass skywalk experiences, sacred Pemayangtse monastery, and lush waterfalls.',
  'March to May & October to December', '{3,4,5,10,11,12}'::integer[],
  9500, 23000, 2, 4,
  27.3183, 88.2403, '/images/dest-pelling.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Choose a clear-morning balcony room facing north-west for sunrise over the massif.","Start local sightseeing early before afternoon valley clouds roll in."}'::text[], null,
  'https://www.sikkimtourism.gov.in/', '2026-12-15'::date, '{"nature","comfort","balanced","spiritual"}'::text[],
  'Bagdogra Airport (IXB) / NJP (~135 km)', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'hill-stations'
where s.state_code = 'SK'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'pelling');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-pelling.jpg', 'Pelling, Sikkim', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'pelling';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'pelling');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Chenrezig Statue & Glass Skywalk', 'Towering statue overlooking mountain valleys accessed via India’s first glass skywalk.', 'Viewpoint', 2, 27.3055, 88.2213, 100, 'morning', false
from public.destinations where slug = 'pelling';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Pemayangtse Monastery', '17th-century monastery showcasing intricate wooden sculptures and mountain silence.', 'Spiritual', 1.5, 27.3046, 88.2519, 20, 'morning', false
from public.destinations where slug = 'pelling';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Rabdentse Ruins Forest Walk', 'Atmospheric moss-covered ruins of Sikkim’s second capital reached through chestnut woods.', 'Heritage', 2, 27.3025, 88.2569, 0, 'afternoon', true
from public.destinations where slug = 'pelling';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Khecheopalri Wishing Lake', 'Sacred forested lake revered by both Buddhists and Hindus for its crystal stillness.', 'Nature', 2, 27.3492, 88.1904, 30, 'afternoon', false
from public.destinations where slug = 'pelling';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Lachung', 'lachung', 'Alpine mountain village gateway to Yumthang’s valley of flowers', 'High in North Sikkim, Lachung sits beside a rushing glacial river framed by snow peaks and apple orchards. It is the base for unforgettable trips to Yumthang Valley and Zero Point.',
  'March to June & October to November', '{3,4,5,6,10,11}'::integer[],
  12500, 29000, 3, 4,
  27.689, 88.7429, '/images/dest-lachung.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Pack heavy woollens year-round; Yumthang mornings regularly dip near freezing.","Check live road conditions after heavy rain or snowfall before departing Gangtok."}'::text[], 'North Sikkim Protected Area Permit (PAP) is strictly mandatory and must be arranged in advance through a registered Sikkim tour operator with valid ID and photographs.',
  'https://www.sikkimtourism.gov.in/', '2026-12-15'::date, '{"adventure","nature","comfort"}'::text[],
  'Gangtok (105 km mountain drive)', true, true, 'published'
from public.states s
join public.categories c on c.slug = 'waterfalls-valleys'
where s.state_code = 'SK'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'lachung');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-lachung.jpg', 'Lachung, Sikkim', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'lachung';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'lachung');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Yumthang Valley of Flowers', 'Sweeping glacial valley at 3,564 metres bursting with rhododendrons in spring and snow in winter.', 'Nature', 3.5, 27.8266, 88.6959, 0, 'morning', false
from public.destinations where slug = 'lachung';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Yumesamdong (Zero Point)', 'Dramatic high-altitude amphitheatre where the motorable road meets towering glaciers.', 'Adventure', 2.5, 27.9102, 88.6968, 0, 'morning', false
from public.destinations where slug = 'lachung';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Lachung Monastery & Village Walk', 'Traditional wooden-roofed village stroll beside prayer flags and terraced buckwheat fields.', 'Culture', 2, 27.6941, 88.7484, 0, 'afternoon', true
from public.destinations where slug = 'lachung';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Bhim Nala Waterfall Stop', 'Soaring three-tiered waterfall en route between Chungthang and Lachung.', 'Waterfall', 1, 27.6612, 88.7244, 0, 'afternoon', true
from public.destinations where slug = 'lachung';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Namchi', 'namchi', 'Peaceful hilltop town famed for monumental statues & tea estates', 'Meaning "Sky High", South Sikkim’s serene headquarters combines monumental spiritual complexes, panoramic ridge gardens, and proximity to the organic Temi Tea Estate.',
  'March to May & October to December', '{3,4,5,10,11,12}'::integer[],
  7500, 17000, 2, 3,
  27.167, 88.3652, '/images/dest-namchi.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Include a morning detour to Temi Tea Garden — Sikkim’s only tea estate.","Ideal slower-paced base for families and senior travellers."}'::text[], null,
  'https://www.sikkimtourism.gov.in/', '2026-12-15'::date, '{"spiritual","nature","balanced","weekend"}'::text[],
  'New Jalpaiguri (NJP) / Bagdogra (~100 km)', false, true, 'published'
from public.states s
join public.categories c on c.slug = 'spiritual'
where s.state_code = 'SK'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'namchi');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-namchi.jpg', 'Namchi, Sikkim', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'namchi';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'namchi');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Samdruptse Hill Statue', 'Monumental 45-metre Padmasambhava statue overlooking forested valleys and Kanchenjunga.', 'Spiritual', 2, 27.1755, 88.3688, 40, 'morning', false
from public.destinations where slug = 'namchi';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Siddheshwar Dham (Char Dham)', 'Hilltop pilgrimage park featuring scaled replicas of India’s four sacred dhams and twelve jyotirlingas.', 'Spiritual', 2.5, 27.1612, 88.3522, 50, 'afternoon', false
from public.destinations where slug = 'namchi';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Temi Tea Garden Viewpoint', 'Organic mountain tea estate framed by cherry blossom trees in late autumn.', 'Nature', 2, 27.2345, 88.4239, 0, 'morning', true
from public.destinations where slug = 'namchi';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Namchi Rock Garden Sunset', 'Manicured hillside terraces offering crisp sunset colours across the Rangeet valley.', 'Leisure', 1.5, 27.1691, 88.3642, 20, 'evening', true
from public.destinations where slug = 'namchi';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Puri', 'puri', 'Sacred coastal pilgrimage town beside the Blue Flag Golden Beach', 'One of India’s four sacred Char Dham sites, Puri unites centuries-old Jagannath temple traditions, exquisite Pattachitra craft villages, and wide breezy Bay of Bengal beaches.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  5500, 15000, 2, 4,
  19.8135, 85.8312, '/images/dest-puri.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Leave phones, bags, and leather items safely at your stay or official locker before entering the temple.","Golden Beach is cleanest and calmest shortly after sunrise."}'::text[], null,
  'https://odishatourism.gov.in/', '2026-12-15'::date, '{"heritage","spiritual","budget","weekend","balanced"}'::text[],
  'Puri Railway Station / Bhubaneswar Airport (BBI, 60 km)', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'spiritual'
where s.state_code = 'OD'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'puri');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-puri.jpg', 'Puri, Odisha', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'puri';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'puri');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Shree Jagannath Temple', 'Revered 12th-century Kalinga-style temple complex towering over Puri’s historic core.', 'Spiritual', 2.5, 19.8049, 85.8179, 0, 'morning', false
from public.destinations where slug = 'puri';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Golden Beach (Blue Flag Certified)', 'Spotless, lifeguard-patrolled beachfront ideal for morning swims and golden twilight strolls.', 'Beach', 2, 19.7982, 85.8249, 30, 'evening', false
from public.destinations where slug = 'puri';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Raghurajpur Heritage Crafts Village', 'Artisan village where every household practises traditional Pattachitra palm-leaf painting.', 'Culture', 2.5, 19.8828, 85.8226, 0, 'afternoon', true
from public.destinations where slug = 'puri';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Sudarshan Crafts Museum & Lighthouse', 'Showcase of Odia stone/wood sculpture capped with panoramic sunset views over the bay.', 'Heritage', 1.5, 19.7931, 85.8027, 40, 'evening', true
from public.destinations where slug = 'puri';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Konark', 'konark', 'UNESCO Sun Temple masterpiece & serene Marine Drive coast', 'Built as a colossal stone chariot for the Sun God, Konark’s 13th-century temple is among the finest sculptural wonders in India, connected to Puri by a scenic casuarina-lined coastal highway.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  4800, 12000, 1, 2,
  19.8876, 86.0945, '/images/dest-konark.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Hire an official ASI guide for an hour to appreciate the astronomical sundial wheels.","Arrive early morning for warm light across the sandstone reliefs."}'::text[], null,
  'https://odishatourism.gov.in/', '2026-12-15'::date, '{"heritage","weekend","budget","balanced"}'::text[],
  'Puri (35 km) / Bhubaneswar Airport (65 km)', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'heritage-culture'
where s.state_code = 'OD'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'konark');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-konark.jpg', 'Konark, Odisha', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'konark';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'konark');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Konark Sun Temple (UNESCO)', 'Monumental 24-wheeled sandstone chariot famous for intricate carvings and solar alignment.', 'Heritage', 2.5, 19.8876, 86.0945, 40, 'morning', false
from public.destinations where slug = 'konark';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Chandrabhaga Beach', 'Serene, relatively uncrowded golden shoreline 3 km east of the temple.', 'Beach', 2, 19.8669, 86.1128, 0, 'evening', false
from public.destinations where slug = 'konark';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'ASI Archaeological Museum Konark', 'Compact museum housing recovered celestial sculptures and fallen temple friezes.', 'Heritage', 1.5, 19.8902, 86.0919, 10, 'afternoon', true
from public.destinations where slug = 'konark';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Ramchandi Estuary Drive', 'Quiet confluence where the Kushabhadra river meets the sea along Marine Drive.', 'Nature', 1.5, 19.8492, 86.0604, 0, 'afternoon', true
from public.destinations where slug = 'konark';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Bhubaneswar', 'bhubaneswar', 'Temple City uniting ancient rock-cut caves & modern urban comfort', 'Known as India’s Temple City, Bhubaneswar preserves hundreds of sandstone shrines alongside the Jain rock-cut caves of Udayagiri & Khandagiri, tribal museums, and easy connectivity to Puri and Chilika.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  5200, 13500, 2, 3,
  20.2961, 85.8245, '/images/dest-bhubaneswar.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Explore Old Town temples around Bindusagar Lake on foot during early morning hours.","Visit the Odisha State Tribal Museum — widely regarded as one of India’s best."}'::text[], null,
  'https://odishatourism.gov.in/', '2026-12-15'::date, '{"heritage","balanced","comfort","weekend"}'::text[],
  'Biju Patnaik International Airport (BBI)', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'heritage-culture'
where s.state_code = 'OD'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'bhubaneswar');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-bhubaneswar.jpg', 'Bhubaneswar, Odisha', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'bhubaneswar';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'bhubaneswar');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Udayagiri & Khandagiri Caves', '2nd-century BCE rock-cut Jain monastery caves perched on twin sandstone hills.', 'Heritage', 2.5, 20.2631, 85.7858, 25, 'morning', false
from public.destinations where slug = 'bhubaneswar';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Mukteshwar & Lingaraj Heritage Precinct', 'Masterpieces of Kalinga temple architecture framing the ancient Bindusagar tank.', 'Spiritual', 2.5, 20.2423, 85.8404, 0, 'morning', false
from public.destinations where slug = 'bhubaneswar';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Odisha State Tribal Museum', 'Immersive galleries showcasing indigenous dwellings, textiles, and living traditions.', 'Culture', 2, 20.2784, 85.8047, 0, 'afternoon', true
from public.destinations where slug = 'bhubaneswar';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Dhauli Shanti Stupa', 'White hilltop peace pagoda overlooking the historic Daya river valley at sunset.', 'Spiritual', 1.5, 20.1924, 85.8396, 0, 'evening', false
from public.destinations where slug = 'bhubaneswar';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Chilika Lake', 'chilika-lake', 'Asia’s largest brackish lagoon of Irrawaddy dolphins & migratory birds', 'Spanning over 1,100 sq km, Chilika Lake is a tranquil coastal sanctuary dotted with quiet islands, fishing hamlets, playful Irrawaddy dolphins near Satapada, and winter flocks of flamingos.',
  'November to February', '{11,12,1,2}'::integer[],
  5000, 12500, 1, 3,
  19.7266, 85.3177, '/images/dest-chilika.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Book boats through the official OTDC jetty rate chart at Satapada or Barkul.","Bring binoculars for Mangalajodi wetlands between December and January."}'::text[], null,
  'https://www.chilika.com/', '2026-12-15'::date, '{"nature","weekend","budget","balanced"}'::text[],
  'Balugaon Railway Station / Puri (50 km to Satapada)', false, true, 'published'
from public.states s
join public.categories c on c.slug = 'nature-wildlife'
where s.state_code = 'OD'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'chilika-lake');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-chilika.jpg', 'Chilika Lake, Odisha', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'chilika-lake';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'chilika-lake');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Satapada Dolphin Boat Safari', 'Early-morning lagoon boat excursion to spot rare Irrawaddy dolphins near the sea mouth.', 'Wildlife', 3, 19.6716, 85.4394, 600, 'morning', false
from public.destinations where slug = 'chilika-lake';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Mangalajodi Community Bird Sanctuary', 'Award-winning eco-tourism wetland navigated by silent hand-rowed country boats.', 'Nature', 3, 19.9142, 85.4342, 500, 'morning', true
from public.destinations where slug = 'chilika-lake';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Kalijai Island Temple', 'Sacred island shrine set against shimmering afternoon horizons across the lagoon.', 'Spiritual', 2, 19.6606, 85.1743, 250, 'afternoon', false
from public.destinations where slug = 'chilika-lake';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Barkul Lagoon Sunset Point', 'Peaceful boardwalk beside resting fishing boats and amber twilight reflections.', 'Leisure', 1.5, 19.7495, 85.1973, 0, 'evening', true
from public.destinations where slug = 'chilika-lake';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Shillong', 'shillong', 'Pine-scented hill capital of live music, lakes & warm cafés', 'Known as the Scotland of the East, Shillong blends rolling pine hills, colonial cottages, soulful indie music culture, emerald Umiam Lake, and effortless access to Meghalaya’s canyons and waterfalls.',
  'September to May', '{9,10,11,12,1,2,3,4,5}'::integer[],
  9000, 22000, 2, 4,
  25.5788, 91.8933, '/images/dest-shillong.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Most shops and markets close by 8:00 PM — plan dinners early.","Shared Sumo taxis from Guwahati Railway Station/Airport are economical and frequent."}'::text[], null,
  'https://www.meghalayatourism.in/', '2026-12-15'::date, '{"balanced","nature","comfort","weekend","budget"}'::text[],
  'Guwahati Airport (GAU, ~118 km) / Shillong (SHL)', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'hill-stations'
where s.state_code = 'ML'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'shillong');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-shillong.jpg', 'Shillong, Meghalaya', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'shillong';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'shillong');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Umiam Lake Viewpoint & Waters', 'Sweeping mountain reservoir ringed by pine forests just north of Shillong.', 'Nature', 2, 25.6562, 91.8898, 40, 'morning', false
from public.destinations where slug = 'shillong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Laitlum Canyons', 'Breathtaking clifftop amphitheatre overlooking deep terraced emerald valleys.', 'Viewpoint', 3, 25.4486, 91.9082, 20, 'morning', true
from public.destinations where slug = 'shillong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Don Bosco Museum of Indigenous Cultures', 'Seven-storey architectural museum exploring the heritage of Northeast India’s communities.', 'Culture', 2.5, 25.5889, 91.8942, 100, 'afternoon', false
from public.destinations where slug = 'shillong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Ward’s Lake & Police Bazar Cafés', 'Relaxing horseshoe lake stroll followed by local Khasi food and acoustic cafés.', 'Leisure', 2, 25.5797, 91.8856, 30, 'evening', false
from public.destinations where slug = 'shillong';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Cherrapunji', 'cherrapunji', 'Dramatic cliffside waterfalls, limestone caves & living root bridges', 'Locally known as Sohra, Cherrapunji is famed for mist-draped plateaus, soaring waterfalls like Nohkalikai, ancient Khasi living root bridges, and rewarding valley treks.',
  'September to May (June–August for peak monsoon drama)', '{9,10,11,12,1,2,3,4,5}'::integer[],
  9500, 21000, 2, 4,
  25.2702, 91.7323, '/images/dest-cherrapunji.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Pack grippy trekking shoes and a light rain jacket regardless of the season.","Begin the Double Decker Root Bridge trek before 7:30 AM to beat midday humidity."}'::text[], null,
  'https://www.meghalayatourism.in/', '2026-12-15'::date, '{"adventure","nature","balanced","budget"}'::text[],
  'Shillong (55 km) / Guwahati (150 km)', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'waterfalls-valleys'
where s.state_code = 'ML'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'cherrapunji');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-cherrapunji.jpg', 'Cherrapunji, Meghalaya', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'cherrapunji';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'cherrapunji');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Double Decker Living Root Bridge (Nongriat)', 'Iconic hand-woven rubber-tree bridge reached via a scenic 3,000-step rainforest descent.', 'Adventure', 5.5, 25.2512, 91.6716, 50, 'morning', false
from public.destinations where slug = 'cherrapunji';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Nohkalikai Falls Viewpoint', 'India’s tallest plunge waterfall dropping into a vibrant jade pool framed by sheer cliffs.', 'Waterfall', 1.5, 25.2756, 91.6865, 50, 'morning', false
from public.destinations where slug = 'cherrapunji';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Mawsmai & Arwah Limestone Caves', 'Illuminated cavern passages showcasing ancient stalactites, stalagmites, and fossils.', 'Nature', 2, 25.2442, 91.7244, 60, 'afternoon', false
from public.destinations where slug = 'cherrapunji';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Wei Sawdong Three-Tiered Falls', 'Quiet bamboo-ladder trail leading to emerald stepped cascade pools.', 'Waterfall', 2, 25.2722, 91.6774, 40, 'afternoon', true
from public.destinations where slug = 'cherrapunji';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Dawki', 'dawki', 'Glass-clear Umngot river waters & riverside camping cliffs', 'Nestled along the India–Bangladesh border, Dawki and neighbouring Shnongpdeng captivate travellers with astonishingly transparent river waters where wooden boats appear to float in mid-air.',
  'November to April (clearest water visibility)', '{11,12,1,2,3,4}'::integer[],
  8000, 18500, 1, 2,
  25.1846, 92.0209, '/images/state-meghalaya.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Avoid the monsoon months if you specifically want crystal-clear river visibility.","Overnight camping at Shnongpdeng (8 km upstream) is quieter and more scenic than Dawki town."}'::text[], null,
  'https://www.meghalayatourism.in/', '2026-12-15'::date, '{"adventure","nature","weekend","balanced"}'::text[],
  'Shillong (82 km) / Guwahati (175 km)', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'waterfalls-valleys'
where s.state_code = 'ML'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'dawki');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/state-meghalaya.jpg', 'Dawki, Meghalaya', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'dawki';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'dawki');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Umngot River Boating', 'Signature drift across transparent jade waters revealing pebbles several metres below.', 'Experience', 2, 25.1904, 92.0273, 400, 'morning', false
from public.destinations where slug = 'dawki';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Shnongpdeng Pebble Beach & Kayaking', 'Upstream adventure village offering kayaking, cliff jumping, and calm camping.', 'Adventure', 3, 25.2116, 92.0297, 500, 'afternoon', true
from public.destinations where slug = 'dawki';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Krang Shuri Waterfall', 'Picture-perfect turquoise plunge pool tucked in the Jaintia Hills en route to Dawki.', 'Waterfall', 2, 25.3081, 92.1856, 50, 'afternoon', false
from public.destinations where slug = 'dawki';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Historic Suspension Bridge View', '1932 colonial suspension bridge framing sweeping views of the river gorge at dusk.', 'Heritage', 1, 25.1846, 92.0209, 0, 'evening', false
from public.destinations where slug = 'dawki';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Mawlynnong', 'mawlynnong', 'Community-led garden village celebrated as Asia’s cleanest', 'Set amid lush betel-nut groves in the East Khasi Hills, Mawlynnong charms visitors with spotless flower-lined pathways, bamboo skywalks overlooking Bangladesh plains, and a nearby single-decker living root bridge.',
  'October to April', '{10,11,12,1,2,3,4}'::integer[],
  6800, 15000, 1, 2,
  25.2022, 91.9163, '/images/dest-mawlynnong.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Respect local village guidelines, avoid single-use plastic, and support local homestays.","Easily combined in a single scenic circuit with Dawki and Riwai."}'::text[], null,
  'https://www.meghalayatourism.in/', '2026-12-15'::date, '{"nature","weekend","balanced","budget"}'::text[],
  'Shillong (78 km)', false, true, 'published'
from public.states s
join public.categories c on c.slug = 'hill-stations'
where s.state_code = 'ML'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'mawlynnong');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-mawlynnong.jpg', 'Mawlynnong, Meghalaya', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'mawlynnong';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'mawlynnong');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Mawlynnong Village Lanes & Church', 'Unhurried stroll past flowering gardens, bamboo dustbins, and the historic Epiphany church.', 'Culture', 2, 25.2022, 91.9163, 0, 'morning', false
from public.destinations where slug = 'mawlynnong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Riwai Single-Decker Living Root Bridge', 'Accessible 15-minute walk to a thriving century-old root bridge suspended over a stream.', 'Nature', 1.5, 25.2055, 91.9022, 30, 'morning', false
from public.destinations where slug = 'mawlynnong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Bamboo Sky Walk Viewpoint', 'Elevated hand-tied bamboo platform looking across emerald canopies to distant plains.', 'Viewpoint', 1, 25.1972, 91.9169, 30, 'afternoon', true
from public.destinations where slug = 'mawlynnong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Balancing Rock & Khasi Lunch Stop', 'Geological curiosity followed by a fresh home-cooked traditional Khasi meal.', 'Culture', 1.5, 25.2003, 91.9144, 20, 'afternoon', true
from public.destinations where slug = 'mawlynnong';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Guwahati', 'guwahati', 'Brahmaputra riverfront gateway of sacred hills & Assam cuisine', 'Straddling the mighty Brahmaputra river, Guwahati serves as Northeast India’s vibrant hub, blending hilltop Kamakhya Temple traditions, river islands, silk bazaars, and soulful Assamese thalis.',
  'October to April', '{10,11,12,1,2,3,4}'::integer[],
  5800, 15000, 2, 3,
  26.1445, 91.7362, '/images/dest-guwahati.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Visit Kamakhya Temple early morning for shorter queues.","Take the Brahmaputra evening river cruise for unbeatable views of the bridge and hills."}'::text[], null,
  'https://tourism.assam.gov.in/', '2026-12-15'::date, '{"spiritual","heritage","balanced","weekend"}'::text[],
  'Lokpriya Gopinath Bordoloi Airport (GAU) / Guwahati Station', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'spiritual'
where s.state_code = 'AS'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'guwahati');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-guwahati.jpg', 'Guwahati, Assam', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'guwahati';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'guwahati');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Kamakhya Temple (Nilachal Hill)', 'Ancient Shakti Peetha perched above the river with sweeping city panoramas.', 'Spiritual', 2.5, 26.1664, 91.7056, 0, 'morning', false
from public.destinations where slug = 'guwahati';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Umananda Peacock Island Ferry', 'Short river ferry to the world’s smallest inhabited river island temple.', 'Heritage', 2, 26.1963, 91.7449, 100, 'afternoon', false
from public.destinations where slug = 'guwahati';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Sualkuchi Silk Weaving Village', 'Explore handlooms crafting prized golden Muga and Eri Assam silks (35 km away).', 'Culture', 3, 26.1684, 91.5734, 0, 'afternoon', true
from public.destinations where slug = 'guwahati';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Brahmaputra Sunset Cruise', 'Relaxing evening deck cruise past riverside ghats glowing in golden twilight.', 'Leisure', 1.5, 26.1916, 91.7511, 350, 'evening', false
from public.destinations where slug = 'guwahati';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Kaziranga', 'kaziranga', 'UNESCO floodplains home to the iconic one-horned rhinoceros', 'Kaziranga National Park stretches across tall elephant grass, wetlands, and forested ridges sheltering two-thirds of the world’s greater one-horned rhinoceroses alongside elephants, swamp deer, and rich birdlife.',
  'November to April (park closed during monsoon)', '{11,12,1,2,3,4}'::integer[],
  10500, 28000, 2, 3,
  26.5775, 93.1711, '/images/state-assam.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Split safaris between Kohora (Central) and Bagori (Western) ranges for varied terrain.","Wear muted earth-tone clothing and carry a windcheater for open-jeep morning drives."}'::text[], 'Kaziranga safari zone permits (jeep/elephant) must be booked through authorised park counters or the official Assam Forest portal. Ranges close annually from roughly May to October.',
  'https://www.kaziranga-national-park.com/', '2026-12-15'::date, '{"nature","adventure","comfort","balanced"}'::text[],
  'Jorhat Airport (JRH, 95 km) / Guwahati (215 km)', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'nature-wildlife'
where s.state_code = 'AS'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'kaziranga');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/state-assam.jpg', 'Kaziranga, Assam', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'kaziranga';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'kaziranga');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Kohora Central Range Jeep Safari', 'Signature wetland and grassland drive famed for close rhino and wild buffalo sightings.', 'Wildlife', 3, 26.5831, 93.3621, 950, 'morning', false
from public.destinations where slug = 'kaziranga';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Bagori Western Range Safari', 'Marshy expanse favoured by migratory waterfowl, pelicans, and grazing herds.', 'Wildlife', 3, 26.5858, 93.2712, 950, 'afternoon', false
from public.destinations where slug = 'kaziranga';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Orchid & Biodiversity Park', 'Largest orchid park in India showcasing native blooms, folk dances, and local crafts.', 'Culture', 2, 26.5809, 93.4044, 150, 'afternoon', false
from public.destinations where slug = 'kaziranga';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Tea Estate Sunset Walk (Hathikuli)', 'Quiet golden-hour stroll along organic tea garden lanes bordering the forest edge.', 'Nature', 1.5, 26.5784, 93.4161, 0, 'evening', true
from public.destinations where slug = 'kaziranga';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Majuli', 'majuli', 'World’s largest river island of satras, mask-making & slow sunsets', 'Floating in the mighty Brahmaputra, Majuli offers an unforgettable slow-travel rhythm: bicycle rides across rice fields, centuries-old neo-Vaishnavite monasteries (satras), clay mask artisans, and Mising bamboo stilt villages.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  7200, 16500, 2, 3,
  26.9547, 94.1665, '/images/dest-majuli.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Check Nimati Ghat ferry timings in advance — morning ferries offer the calmest crossings.","Rent a bicycle locally; flat dirt roads make cycling the best way to see Majuli."}'::text[], null,
  'https://tourism.assam.gov.in/', '2026-12-15'::date, '{"heritage","nature","budget","balanced"}'::text[],
  'Jorhat Airport (JRH) + Nimati Ghat Ferry (~1.5 hr)', false, true, 'published'
from public.states s
join public.categories c on c.slug = 'islands-riverine'
where s.state_code = 'AS'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'majuli');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-majuli.jpg', 'Majuli, Assam', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'majuli';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'majuli');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Samaguri Satra Mask-Making Workshop', 'Living monastic tradition crafting expressive bamboo-and-clay masks used in Bhaona theatre.', 'Culture', 2, 26.9422, 94.1391, 0, 'morning', false
from public.destinations where slug = 'majuli';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Auniati & Kamalabari Satras', 'Historic Vaishnavite monastic centres displaying manuscripts, classical dance, and serene shrines.', 'Spiritual', 2.5, 26.9218, 94.1422, 0, 'afternoon', false
from public.destinations where slug = 'majuli';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Salmora Traditional Pottery Village', 'Riverside artisan community sculpting hand-beaten clay pots without a potter’s wheel.', 'Culture', 2, 26.9154, 94.2345, 0, 'afternoon', true
from public.destinations where slug = 'majuli';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Brahmaputra Sandbank Sunset', 'Tranquil evening sky painted amber across vast braided river channels.', 'Nature', 1.5, 26.9061, 94.1782, 0, 'evening', true
from public.destinations where slug = 'majuli';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Haflong', 'haflong', 'Assam’s only hill station of misty lakes & quiet Barail ridges', 'Known as the Switzerland of the East, Haflong is an unspoiled hill retreat in Dima Hasao surrounded by lush blue hills, calm Haflong Lake, hanging bridges, and indigenous Dimasa heritage.',
  'October to April', '{10,11,12,1,2,3,4}'::integer[],
  6800, 15500, 2, 3,
  25.1695, 93.0169, '/images/dest-haflong.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"The scenic Vistadome train from Guwahati to New Haflong is an experience in itself.","Stay close to the town lakefront for effortless morning walks."}'::text[], null,
  'https://tourism.assam.gov.in/', '2026-12-15'::date, '{"nature","budget","weekend","balanced"}'::text[],
  'New Haflong Railway Station / Silchar Airport (IXS, 100 km)', false, true, 'published'
from public.states s
join public.categories c on c.slug = 'hill-stations'
where s.state_code = 'AS'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'haflong');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-haflong.jpg', 'Haflong, Assam', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'haflong';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'haflong');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Haflong Lake & Hanging Bridge', 'Tranquil highland lake framed by mist-covered pines and a swaying pedestrian bridge.', 'Nature', 2, 25.1749, 93.0145, 30, 'morning', false
from public.destinations where slug = 'haflong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Jatinga Ridge & Viewpoint', 'Scenic hilltop village offering sweeping valley panoramas along the Barail range.', 'Viewpoint', 2, 25.1255, 93.0352, 0, 'afternoon', false
from public.destinations where slug = 'haflong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Panimoor Waterfall', 'Wide roaring cascade tumbling over rocky tiers surrounded by forest.', 'Waterfall', 3, 25.6368, 92.8152, 0, 'morning', true
from public.destinations where slug = 'haflong';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Ethnic Village & Sunset Ridge', 'Peaceful hillside cultural village highlighting traditional Dimasa textiles and vistas.', 'Culture', 1.5, 25.1618, 93.0085, 20, 'evening', true
from public.destinations where slug = 'haflong';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Agra', 'agra', 'Home of the Taj Mahal, grand Mughal forts & timeless marble craft', 'Set on the banks of the Yamuna, Agra preserves India’s most iconic monument alongside the sprawling Agra Fort, serene Mehtab Bagh sunset gardens, and the deserted imperial city of Fatehpur Sikri.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  5500, 15000, 2, 3,
  27.1767, 78.0081, '/images/dest-agra.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Taj Mahal is closed on Fridays — plan your itinerary around this.","Enter at sunrise (East or West Gate) for cool air and soft golden marble light."}'::text[], null,
  'https://uptourism.gov.in/', '2026-12-15'::date, '{"heritage","weekend","balanced","comfort","budget"}'::text[],
  'Agra Cantt Station / Agra Airport (AGR) / Delhi (230 km)', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'heritage-culture'
where s.state_code = 'UP'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'agra');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-agra.jpg', 'Agra, Uttar Pradesh', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'agra';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'agra');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Taj Mahal Sunrise Visit', 'UNESCO World Heritage white marble mausoleum glowing softly at dawn.', 'Heritage', 2.5, 27.1751, 78.0421, 250, 'morning', false
from public.destinations where slug = 'agra';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Agra Fort', 'Massive red sandstone Mughal citadel housing marble palaces and river-facing pavilions.', 'Heritage', 2, 27.1795, 78.0211, 50, 'afternoon', false
from public.destinations where slug = 'agra';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Mehtab Bagh Sunset View', 'Charbagh garden directly across the Yamuna offering uncluttered sunset Taj reflections.', 'Viewpoint', 1.5, 27.1801, 78.0422, 25, 'evening', true
from public.destinations where slug = 'agra';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Fatehpur Sikri Excursion', 'Abandoned 16th-century sandstone capital featuring Buland Darwaza and intricate courtyards.', 'Heritage', 3, 27.0945, 77.6679, 50, 'afternoon', false
from public.destinations where slug = 'agra';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Varanasi', 'varanasi', 'Ancient sacred city of dawn boats, Ganga Aarti & silk lanes', 'One of the world’s oldest living cities, Varanasi captivates travellers with luminous riverfront ghats, soulful evening Ganga Aarti rituals, classical music traditions, Banarasi weaving alleys, and nearby Buddhist Sarnath.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  5800, 15500, 2, 4,
  25.3176, 82.9739, '/images/dest-varanasi.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Book a morning boat ride from Assi Ghat before 6:00 AM for Subah-e-Banaras.","Arrive 45 minutes early at Dashashwamedh Ghat for front-row evening Aarti views."}'::text[], null,
  'https://uptourism.gov.in/', '2026-12-15'::date, '{"spiritual","heritage","balanced","budget","weekend"}'::text[],
  'Lal Bahadur Shastri Airport (VNS) / Varanasi Junction', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'spiritual'
where s.state_code = 'UP'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'varanasi');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-varanasi.jpg', 'Varanasi, Uttar Pradesh', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'varanasi';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'varanasi');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Assi Ghat Sunrise Boat Ride', 'Serene wooden boat drift past historic river ghats awakening to morning chants and mist.', 'Experience', 2.5, 25.2892, 83.0067, 300, 'morning', false
from public.destinations where slug = 'varanasi';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Kashi Vishwanath Dham Corridor', 'Revered Jyotirlinga shrine linked cleanly to the sacred Ganga riverfront promenade.', 'Spiritual', 2, 25.3109, 83.0107, 0, 'morning', false
from public.destinations where slug = 'varanasi';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Sarnath Buddhist Circuit', 'Peaceful site where Buddha gave his first sermon, featuring Dhamek Stupa and museum.', 'Heritage', 2.5, 25.3814, 83.0214, 25, 'afternoon', false
from public.destinations where slug = 'varanasi';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Dashashwamedh Ghat Ganga Aarti', 'Unforgettable synchronized brass-lamp ceremony reflected across twilight river waters.', 'Spiritual', 2, 25.3069, 83.0104, 0, 'evening', false
from public.destinations where slug = 'varanasi';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Ayodhya', 'ayodhya', 'Sacred Saryu river city of temples, heritage walks & glowing ghats', 'Rooted in centuries of devotion, Ayodhya pairs the grand Shri Ram Janmabhoomi Mandir with serene Saryu Ghat evening aartis, historic Hanuman Garhi hill shrine, and revitalized pilgrim walkways.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  4800, 12500, 2, 3,
  26.7922, 82.1998, '/images/dest-ayodhya.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Deposit phones and smartwatches at official lockers before entering the main temple complex.","Weekdays are far quieter than weekends and major festival dates."}'::text[], null,
  'https://uptourism.gov.in/', '2026-12-15'::date, '{"spiritual","heritage","balanced","weekend","budget"}'::text[],
  'Maharishi Valmiki Airport (AYJ) / Ayodhya Dham Junction', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'spiritual'
where s.state_code = 'UP'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'ayodhya');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-ayodhya.jpg', 'Ayodhya, Uttar Pradesh', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'ayodhya';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'ayodhya');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Shri Ram Janmabhoomi Mandir', 'Grand Nagara-style carved sandstone temple complex drawing visitors from across India.', 'Spiritual', 2.5, 26.7956, 82.1943, 0, 'morning', false
from public.destinations where slug = 'ayodhya';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Hanuman Garhi Temple', 'Historic hilltop fortress shrine overlooking Ayodhya’s bustling pilgrim lanes.', 'Spiritual', 1.5, 26.7959, 82.2016, 0, 'morning', false
from public.destinations where slug = 'ayodhya';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Kanak Bhawan Palace Shrine', 'Ornate courtyard shrine admired for quiet devotional songs and Rajasthani–Bundela arches.', 'Heritage', 1.5, 26.7991, 82.1997, 0, 'afternoon', true
from public.destinations where slug = 'ayodhya';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Ram Ki Paidi & Saryu Aarti', 'Illuminated stepped riverfront promenade glowing vibrantly during the evening ceremony.', 'Leisure', 2, 26.8108, 82.2041, 0, 'evening', false
from public.destinations where slug = 'ayodhya';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Lucknow', 'lucknow', 'City of Nawabs, royal imambaras, chikankari & legendary kebabs', 'Celebrated for gracious tehzeeb, intricate Mughal–Awadhi domes, labyrinthine Bhool Bhulaiya corridors, and unmatched street-to-fine-dining Awadhi cuisine.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  5200, 13500, 2, 3,
  26.8467, 80.9462, '/images/dest-lucknow.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Hire a licensed guide inside Bara Imambara to safely explore the Bhool Bhulaiya maze.","Use Lucknow Metro for quick hops around Hazratganj and the central city."}'::text[], null,
  'https://uptourism.gov.in/', '2026-12-15'::date, '{"heritage","balanced","comfort","weekend","budget"}'::text[],
  'Chaudhary Charan Singh Airport (LKO) / Charbagh Station', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'heritage-culture'
where s.state_code = 'UP'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'lucknow');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-lucknow.jpg', 'Lucknow, Uttar Pradesh', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'lucknow';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'lucknow');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Bara Imambara & Bhool Bhulaiya', 'Monumental 18th-century vaulted hall crowned by a famous rooftop passage labyrinth.', 'Heritage', 2.5, 26.8691, 80.9125, 50, 'morning', false
from public.destinations where slug = 'lucknow';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Rumi Darwaza & Chota Imambara', 'Grand 60-foot gateway leading to a chandelier-lit historic imambara.', 'Heritage', 2, 26.8712, 80.9089, 50, 'afternoon', false
from public.destinations where slug = 'lucknow';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'British Residency Garden Ruins', 'Shaded tree-lined historical complex preserving 1857-era structures and museum.', 'Heritage', 1.5, 26.8613, 80.9277, 25, 'afternoon', true
from public.destinations where slug = 'lucknow';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Hazratganj & Chowk Food Walk', 'Evening stroll mixing colonial arcade shopping, chikankari crafts, and iconic Awadhi bites.', 'Culture', 2.5, 26.8496, 80.9462, 0, 'evening', false
from public.destinations where slug = 'lucknow';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Mathura & Vrindavan', 'mathura-vrindavan', 'Twin Yamuna heritage towns of devotional music, ghats & temples', 'Just south of Delhi, Mathura and Vrindavan weave together centuries-old Krishna shrines, glowing white marble Prem Mandir evenings, vibrant sweet shops, and peaceful Yamuna boat rides.',
  'October to March', '{10,11,12,1,2,3}'::integer[],
  4200, 11000, 2, 3,
  27.4924, 77.6737, '/images/dest-mathura.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Avoid peak afternoon crowds at Banke Bihari by going early morning at opening time.","Combine smoothly with Agra (only ~58 km away) for a classic 3–4 day weekend."}'::text[], null,
  'https://uptourism.gov.in/', '2026-12-15'::date, '{"spiritual","weekend","budget","balanced"}'::text[],
  'Mathura Junction / Delhi (160 km)', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'spiritual'
where s.state_code = 'UP'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'mathura-vrindavan');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-mathura.jpg', 'Mathura & Vrindavan, Uttar Pradesh', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'mathura-vrindavan';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'mathura-vrindavan');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Shri Krishna Janmabhoomi', 'Deeply revered pilgrimage complex in the heart of historic Mathura.', 'Spiritual', 2, 27.5046, 77.6704, 0, 'morning', false
from public.destinations where slug = 'mathura-vrindavan';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Banke Bihari Temple (Vrindavan)', 'Beloved historic shrine nestled in vibrant incense-filled old Vrindavan lanes.', 'Spiritual', 2, 27.5806, 77.6904, 0, 'morning', false
from public.destinations where slug = 'mathura-vrindavan';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Prem Mandir Illumination', 'Intricately carved Italian marble temple glowing with colourful evening light shows.', 'Culture', 1.5, 27.5714, 77.6716, 0, 'evening', false
from public.destinations where slug = 'mathura-vrindavan';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Vishram Ghat Evening Boat', 'Calm wooden boat crossing along the Yamuna during sunset lamp offerings.', 'Leisure', 1.5, 27.5056, 77.6845, 150, 'evening', true
from public.destinations where slug = 'mathura-vrindavan';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Rishikesh', 'rishikesh', 'Emerald Ganga rapids, riverside yoga cafés & Himalayan foothills', 'World capital of yoga and North India’s favourite adventure hub, Rishikesh blends peaceful suspension-bridge river views, serene Triveni Ghat evening prayers, white-water rafting, and vibrant bohemian cafés.',
  'September to November & February to May', '{2,3,4,5,9,10,11}'::integer[],
  6000, 16500, 2, 4,
  30.0869, 78.2676, '/images/dest-rishikesh.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Choose government-registered rafting operators with safety briefing and life jackets.","Stay in Tapovan for café energy or near Laxman Jhula / Shivpuri for quieter river views."}'::text[], null,
  'https://uttarakhandtourism.gov.in/', '2026-12-15'::date, '{"adventure","spiritual","weekend","budget","balanced","nature"}'::text[],
  'Dehradun Airport (DED, 20 km) / Yog Nagari Rishikesh Station', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'waterfalls-valleys'
where s.state_code = 'UK'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'rishikesh');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-rishikesh.jpg', 'Rishikesh, Uttarakhand', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'rishikesh';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'rishikesh');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Shivpuri to NIM Beach River Rafting', 'Classic 16 km Grade II–III white-water Ganga rafting stretch framed by forest cliffs.', 'Adventure', 3.5, 30.1362, 78.3879, 1000, 'morning', false
from public.destinations where slug = 'rishikesh';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Beatles Ashram (Chaurasi Kutia)', 'Peaceful forested retreat painted with vibrant murals and quiet meditation domes.', 'Heritage', 2, 30.1149, 78.3168, 150, 'afternoon', true
from public.destinations where slug = 'rishikesh';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Ram Jhula & Riverside Cafés', 'Iconic footbridge linking historic ashrams, bakeries, and serene river beaches.', 'Leisure', 2, 30.1235, 78.3145, 0, 'afternoon', false
from public.destinations where slug = 'rishikesh';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Triveni Ghat / Parmarth Niketan Aarti', 'Soulful sunset bhajans and floating floral lamps along the shimmering Ganga.', 'Spiritual', 1.5, 30.1037, 78.2994, 0, 'evening', false
from public.destinations where slug = 'rishikesh';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Haridwar', 'haridwar', 'Gateway to the Garhwal Himalaya & dazzling Har Ki Pauri evenings', 'Where the sacred Ganga emerges from the mountains onto the northern plains, Haridwar offers unforgettable twilight lamp ceremonies, hilltop ropeway panoramas, and historic vegetarian sweet bazaars.',
  'September to April', '{9,10,11,12,1,2,3,4}'::integer[],
  4500, 11500, 1, 2,
  29.9457, 78.1642, '/images/dest-haridwar.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Sit along the opposite ghat steps for a calmer, wider view of Har Ki Pauri Aarti.","Easily paired with Rishikesh (just 25 km upstream)."}'::text[], null,
  'https://uttarakhandtourism.gov.in/', '2026-12-15'::date, '{"spiritual","weekend","budget","balanced"}'::text[],
  'Haridwar Junction / Dehradun Airport (DED, 35 km)', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'spiritual'
where s.state_code = 'UK'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'haridwar');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-haridwar.jpg', 'Haridwar, Uttarakhand', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'haridwar';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'haridwar');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Har Ki Pauri Evening Ganga Aarti', 'Iconic riverfront ceremony filled with glowing diyas, bells, and devotional energy.', 'Spiritual', 2, 29.9567, 78.171, 0, 'evening', false
from public.destinations where slug = 'haridwar';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Mansa Devi Hilltop Ropeway', 'Scenic cable car climb with sweeping town and Ganga river valley views.', 'Viewpoint', 2, 29.9585, 78.1648, 150, 'morning', false
from public.destinations where slug = 'haridwar';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Chandi Devi Temple (Neel Parvat)', 'Peaceful eastern ridge shrine reached by ropeway or forested walking steps.', 'Spiritual', 2, 29.9344, 78.1795, 180, 'afternoon', false
from public.destinations where slug = 'haridwar';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Bara Bazaar Heritage Walk', 'Historic market famous for brass lamps, Ayurvedic goods, and hot kachoris.', 'Culture', 1.5, 29.9511, 78.1674, 0, 'afternoon', true
from public.destinations where slug = 'haridwar';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Nainital', 'nainital', 'Emerald crater lake town framed by oak hills & nearby Kumaon lakes', 'Tucked in the Kumaon foothills around a shimmering pear-shaped lake, Nainital delights families and weekenders with peaceful boating, ropeway snow views, lively Mall Road evenings, and quiet day loops to Bhimtal and Sattal.',
  'March to June & October to December', '{3,4,5,6,10,11,12}'::integer[],
  7500, 19500, 2, 4,
  29.3803, 79.4636, '/images/dest-nainital.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Take the overnight train to Kathgodam from Delhi for a smooth early-morning mountain climb.","Stay in Bhimtal or Sattal if you prefer quieter pine forests over central Mall Road."}'::text[], null,
  'https://uttarakhandtourism.gov.in/', '2026-12-15'::date, '{"nature","weekend","comfort","balanced","budget"}'::text[],
  'Kathgodam Railway Station (34 km) / Pantnagar (PGH, 68 km)', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'hill-stations'
where s.state_code = 'UK'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'nainital');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-nainital.jpg', 'Nainital, Uttarakhand', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'nainital';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'nainital');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Naini Lake Boating & Mall Road', 'Relaxing rowboat glide across emerald waters reflecting wooded hillsides.', 'Leisure', 2, 29.3847, 79.4562, 300, 'morning', false
from public.destinations where slug = 'nainital';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Snow View Point Aerial Ropeway', 'Quick cable car ascent offering wide panoramas of Nanda Devi on crisp clear mornings.', 'Viewpoint', 2, 29.3991, 79.4619, 300, 'morning', false
from public.destinations where slug = 'nainital';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Bhimtal & Sattal Quiet Lake Loop', 'Half-day scenic drive visiting calm forest-ringed sister lakes and island cafés.', 'Nature', 3.5, 29.3455, 79.5612, 200, 'afternoon', true
from public.destinations where slug = 'nainital';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Tiffin Top (Dorothy’s Seat) Sunset', 'Rewarding pine-forest walk to a breezy stone terrace above town.', 'Adventure', 2, 29.3834, 79.4426, 0, 'evening', true
from public.destinations where slug = 'nainital';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Mussoorie', 'mussoorie', 'Queen of the Hills featuring misty Landour lanes & valley sunsets', 'Perched above the Doon Valley, Mussoorie mixes classic British-era ridge walks, iconic Gun Hill panoramas, refreshing Kempty Falls, and serene pine-shaded cafés up in neighbouring Landour.',
  'March to June & September to December', '{3,4,5,6,9,10,11,12}'::integer[],
  8000, 21000, 2, 4,
  30.4598, 78.0644, '/images/dest-mussoorie.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Walk up to Landour early morning for mountain silence, bakeries, and clear winterline views.","Avoid peak weekend midday traffic on the Dehradun–Mussoorie ghat road."}'::text[], null,
  'https://uttarakhandtourism.gov.in/', '2026-12-15'::date, '{"nature","weekend","comfort","balanced"}'::text[],
  'Dehradun Station / Jolly Grant Airport (DED, 55 km)', true, false, 'published'
from public.states s
join public.categories c on c.slug = 'hill-stations'
where s.state_code = 'UK'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'mussoorie');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-mussoorie.jpg', 'Mussoorie, Uttarakhand', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'mussoorie';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'mussoorie');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Landour & Lal Tibba Heritage Walk', 'Quiet deodar-shaded upper ridge offering bakeries and sweeping Garhwal snow-peak views.', 'Viewpoint', 3, 30.4648, 78.0972, 0, 'morning', true
from public.destinations where slug = 'mussoorie';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Kempty Falls', 'Popular cascading mountain waterfall tucked in a green rocky ravine.', 'Waterfall', 2.5, 30.4879, 78.0369, 100, 'afternoon', false
from public.destinations where slug = 'mussoorie';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Gun Hill Point Ropeway', 'Second-highest point in Mussoorie overlooking the glittering Doon Valley.', 'Viewpoint', 1.5, 30.4562, 78.0706, 200, 'afternoon', false
from public.destinations where slug = 'mussoorie';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Camel’s Back Road Sunset', 'Gentle 3 km evening ridge promenade famous for amber Himalayan winterline skies.', 'Leisure', 1.5, 30.4596, 78.0672, 0, 'evening', false
from public.destinations where slug = 'mussoorie';

insert into public.destinations (
  state_id, category_id, name, slug, tagline, description, best_time, best_months,
  budget_min, budget_max, recommended_days_min, recommended_days_max,
  latitude, longitude, cover_image, cover_image_source, travel_tips, permits_info,
  official_source_url, last_checked_at, travel_styles, nearest_hub,
  is_featured, is_hidden_gem, published_status
)
select
  s.id, c.id, 'Jim Corbett', 'jim-corbett', 'India’s oldest national park of sal forests, elephants & tiger safaris', 'Set in the Himalayan foothills beside the Ramganga river, Jim Corbett National Park combines thrilling early-morning open-jeep safaris across Bijrani and Dhikala with peaceful river resorts and birdlife.',
  'November to May (Dhikala open mid-Nov to mid-Jun)', '{11,12,1,2,3,4,5}'::integer[],
  9500, 24500, 2, 3,
  29.53, 78.7747, '/images/dest-corbett.jpg', 'TripNest Original Editorial Artwork (Generated, Royalty-Free)',
  '{"Book official safari zone permits weeks in advance during winter/holiday weekends.","Carry warm windproof layers for brisk 5:30 AM open-jeep drives."}'::text[], 'Mandatory official Jim Corbett safari permits are booked strictly online through the Uttarakhand Forest Department portal (corbettonline.uk.gov.in) using valid government ID.',
  'https://corbettonline.uk.gov.in/', '2026-12-15'::date, '{"nature","adventure","comfort","weekend","balanced"}'::text[],
  'Ramnagar Railway Station / Pantnagar Airport (PGH, 80 km)', false, false, 'published'
from public.states s
join public.categories c on c.slug = 'nature-wildlife'
where s.state_code = 'UK'
on conflict (slug) do update set
  tagline = excluded.tagline,
  description = excluded.description,
  budget_min = excluded.budget_min,
  budget_max = excluded.budget_max,
  cover_image = excluded.cover_image,
  permits_info = excluded.permits_info,
  last_checked_at = excluded.last_checked_at,
  published_status = excluded.published_status;

delete from public.destination_images where destination_id = (select id from public.destinations where slug = 'jim-corbett');
insert into public.destination_images (destination_id, image_url, caption, display_order, source_name, usage_rights)
select id, '/images/dest-corbett.jpg', 'Jim Corbett, Uttarakhand', 0, 'TripNest Original Editorial Artwork (Generated, Royalty-Free)', 'Original TripNest editorial asset — cleared for web & mobile use'
from public.destinations where slug = 'jim-corbett';
delete from public.attractions where destination_id = (select id from public.destinations where slug = 'jim-corbett');
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Bijrani / Dhikala Zone Jeep Safari', 'Open-top morning safari through grasslands, sal forest, and elephant corridors.', 'Wildlife', 3.5, 29.4619, 79.0512, 1200, 'morning', false
from public.destinations where slug = 'jim-corbett';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Garjiya Devi River Shrine', 'Dramatic temple perched atop a massive rock island in the Kosi River.', 'Spiritual', 1.5, 29.4864, 79.1462, 0, 'afternoon', false
from public.destinations where slug = 'jim-corbett';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Corbett Waterfall Forest Walk', 'Short shaded nature trail leading to a refreshing 20-metre forest cascade.', 'Waterfall', 2, 29.3652, 79.2999, 50, 'afternoon', true
from public.destinations where slug = 'jim-corbett';
insert into public.attractions (destination_id, name, description, category, visit_duration_hours, latitude, longitude, entry_fee_estimate, best_time_of_day, is_hidden_gem)
select id, 'Kosi River Bank Sunset', 'Quiet pebble banks ideal for bird-watching and golden twilight reflections.', 'Nature', 1.5, 29.4422, 79.1445, 0, 'evening', true
from public.destinations where slug = 'jim-corbett';

commit;
