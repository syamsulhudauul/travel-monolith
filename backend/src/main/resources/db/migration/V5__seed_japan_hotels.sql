-- Portable seed data for PostgreSQL 16 and H2 2.x (MODE=PostgreSQL).
-- Date arithmetic uses (CURRENT_DATE + n), which is supported in both PostgreSQL and H2 PostgreSQL mode.

INSERT INTO hotels (id, slug, name, description, city, prefecture, address, timezone, star_rating, guest_rating, review_count, thumbnail_url, images_json, highlights_json, active) VALUES
('htl-tokyo-shinjuku', 'shinjuku-grand-horizon', 'Shinjuku Grand Horizon Hotel', 'High-rise urban sanctuary steps from Shinjuku Station with panoramic Mt. Fuji views and an observation sky-lounge.', 'Tokyo', 'Tokyo', '1-12-8 Nishi-Shinjuku, Shinjuku-ku, Tokyo', 'Asia/Tokyo', 5, 4.75, 1284, '/images/hotels/tokyo-shinjuku.jpg', '["/images/hotels/tokyo-shinjuku.jpg","/images/hotels/tokyo-room.jpg"]', '["3 min walk to Shinjuku Station","Skyline Onsen & Lounge","Late checkout available"]', TRUE),
('htl-kyoto-gion', 'kyoto-gion-machiya-inn', 'Kyoto Gion Machiya Inn', 'Restored cedar-wood ryokan tucked in historic Gion with private hinoki cypress baths and kaiseki breakfast.', 'Kyoto', 'Kyoto', '482 Gionmachi Minamigawa, Higashiyama-ku, Kyoto', 'Asia/Tokyo', 5, 4.88, 942, '/images/hotels/kyoto-gion.jpg', '["/images/hotels/kyoto-gion.jpg","/images/hotels/kyoto-tatami.jpg"]', '["Historic Gion District","Private Hinoki Bath","Seasonal Kaiseki"]', TRUE),
('htl-osaka-namba', 'osaka-namba-riverside', 'Osaka Namba Riverside Hotel', 'Vibrant boutique stay overlooking Dotonbori Canal with express airport rail access and artisan coffee bar.', 'Osaka', 'Osaka', '2-5-14 Dotonbori, Chuo-ku, Osaka', 'Asia/Tokyo', 4, 4.55, 1620, '/images/hotels/osaka-namba.jpg', '["/images/hotels/osaka-namba.jpg","/images/hotels/osaka-room.jpg"]', '["Dotonbori Canal Views","Direct Nankai Airport Line","24h Concierge"]', TRUE),
('htl-hakone-onsen', 'hakone-suimei-onsen', 'Hakone Suimei Onsen Retreat', 'Mountain hot-spring sanctuary surrounded by cedar forests with mineral-rich open-air rotenburo baths.', 'Hakone', 'Kanagawa', '702 Yumoto, Hakone-machi, Ashigarashimo-gun, Kanagawa', 'Asia/Tokyo', 5, 4.91, 715, '/images/hotels/hakone-onsen.jpg', '["/images/hotels/hakone-onsen.jpg","/images/hotels/hakone-bath.jpg"]', '["Natural Volcanic Onsen","Open-Air Rotenburo","Mt. Fuji Trail Access"]', TRUE),
('htl-sapporo-odori', 'sapporo-odori-park-hotel', 'Sapporo Odori Park Grand', 'Nordic-inspired Hokkaido flagship facing Odori Park with fresh seafood breakfast and heated winter walkways.', 'Sapporo', 'Hokkaido', '1-8 Odori-Nishi, Chuo-ku, Sapporo', 'Asia/Tokyo', 4, 4.62, 830, '/images/hotels/sapporo-odori.jpg', '["/images/hotels/sapporo-odori.jpg"]', '["Facing Odori Park","Hokkaido Seafood Buffet","Underground Station Link"]', TRUE),
('htl-okinawa-naha', 'okinawa-naha-terrace', 'Okinawa Naha Coral Terrace', 'Subtropical oceanfront resort featuring an infinity saltwater pool, Ryukyu spa, and sunset terrace.', 'Naha', 'Okinawa', '3-2-10 Nishi, Naha, Okinawa', 'Asia/Tokyo', 4, 4.68, 610, '/images/hotels/okinawa-naha.jpg', '["/images/hotels/okinawa-naha.jpg"]', '["Infinity Saltwater Pool","10 min from Naha Airport","Ryukyu Wellness Spa"]', TRUE),
('htl-kanazawa-kenroku', 'kanazawa-kenroku-house', 'Kanazawa Kenroku Heritage House', 'Refined Ishikawa stay adjacent to Kenrokuen Garden celebrating gold-leaf craft and tranquil courtyard gardens.', 'Kanazawa', 'Ishikawa', '1-4-22 Kenrokumachi, Kanazawa, Ishikawa', 'Asia/Tokyo', 4, 4.79, 488, '/images/hotels/kanazawa-kenroku.jpg', '["/images/hotels/kanazawa-kenroku.jpg"]', '["Steps to Kenrokuen Garden","Artisan Tea Lounge","Complimentary Bicycle Rental"]', TRUE),
('htl-fukuoka-hakata', 'fukuoka-hakata-central', 'Fukuoka Hakata Central Stay', 'Sleek Kyushu hub 2 minutes from Hakata Shinkansen gates with rooftop sauna and yatai food guide.', 'Fukuoka', 'Fukuoka', '2-1-9 Hakataekimae, Hakata-ku, Fukuoka', 'Asia/Tokyo', 4, 4.58, 1105, '/images/hotels/fukuoka-hakata.jpg', '["/images/hotels/fukuoka-hakata.jpg"]', '["2 min to Hakata Station","Rooftop Finnish Sauna","Express Shinkansen Hub"]', TRUE);

INSERT INTO hotel_amenities (hotel_id, amenity_code) VALUES
('htl-tokyo-shinjuku', 'ONSEN'), ('htl-tokyo-shinjuku', 'FREE_WIFI'), ('htl-tokyo-shinjuku', 'NEAR_STATION'), ('htl-tokyo-shinjuku', 'CITY_VIEW'), ('htl-tokyo-shinjuku', 'BREAKFAST'),
('htl-kyoto-gion', 'ONSEN'), ('htl-kyoto-gion', 'FREE_WIFI'), ('htl-kyoto-gion', 'BREAKFAST'), ('htl-kyoto-gion', 'SPA'),
('htl-osaka-namba', 'FREE_WIFI'), ('htl-osaka-namba', 'NEAR_STATION'), ('htl-osaka-namba', 'CITY_VIEW'), ('htl-osaka-namba', 'AIRPORT_SHUTTLE'),
('htl-hakone-onsen', 'ONSEN'), ('htl-hakone-onsen', 'SPA'), ('htl-hakone-onsen', 'BREAKFAST'), ('htl-hakone-onsen', 'PARKING'), ('htl-hakone-onsen', 'FREE_WIFI'),
('htl-sapporo-odori', 'FREE_WIFI'), ('htl-sapporo-odori', 'NEAR_STATION'), ('htl-sapporo-odori', 'BREAKFAST'), ('htl-sapporo-odori', 'PARKING'),
('htl-okinawa-naha', 'POOL'), ('htl-okinawa-naha', 'SPA'), ('htl-okinawa-naha', 'AIRPORT_SHUTTLE'), ('htl-okinawa-naha', 'FREE_WIFI'), ('htl-okinawa-naha', 'BREAKFAST'),
('htl-kanazawa-kenroku', 'FREE_WIFI'), ('htl-kanazawa-kenroku', 'BREAKFAST'), ('htl-kanazawa-kenroku', 'PARKING'), ('htl-kanazawa-kenroku', 'SPA'),
('htl-fukuoka-hakata', 'FREE_WIFI'), ('htl-fukuoka-hakata', 'NEAR_STATION'), ('htl-fukuoka-hakata', 'SPA'), ('htl-fukuoka-hakata', 'CITY_VIEW');

INSERT INTO room_types (id, hotel_id, code, name, description, max_guests, bed_config, size_sqm, total_rooms, is_lab_room) VALUES
('rt-tokyo-deluxe', 'htl-tokyo-shinjuku', 'DLX-KING', 'Deluxe King City View', 'Floor-to-ceiling Shinjuku skyline views with rain shower and Simmons plush king bed.', 2, '1 King Bed', 32, 18, FALSE),
('rt-tokyo-suite', 'htl-tokyo-shinjuku', 'SKY-SUITE', 'Horizon Corner Suite', 'Corner suite with separate living lounge, soaking tub, and club lounge access.', 4, '1 King + 1 Sofa Bed', 54, 6, FALSE),
('rt-lab-last-room', 'htl-tokyo-shinjuku', 'LAB-LAST-ROOM', 'Concurrency Lab Last-Room Suite', 'Dedicated single-inventory suite used for last-room race simulation.', 2, '1 Queen Bed', 28, 1, TRUE),
('rt-kyoto-tatami', 'htl-kyoto-gion', 'TATAMI-STD', 'Traditional Tatami Room', 'Hand-woven tatami mats, shoji screens, and garden courtyard view.', 3, '3 Futons', 34, 12, FALSE),
('rt-kyoto-hinoki', 'htl-kyoto-gion', 'HINOKI-SUITE', 'Private Hinoki Bath Suite', 'Spacious machiya suite with private aromatic cypress soaking tub.', 4, '2 Queen Beds', 48, 4, FALSE),
('rt-osaka-river', 'htl-osaka-namba', 'RIVER-TWIN', 'Dotonbori Twin Room', 'Modern twin room overlooking the canal with soundproofed glazing.', 2, '2 Twin Beds', 26, 24, FALSE),
('rt-osaka-family', 'htl-osaka-namba', 'FAMILY-QUAD', 'Namba Family Quad', 'Connecting layout ideal for families exploring Osaka.', 4, '2 Double Beds', 40, 10, FALSE),
('rt-hakone-roten', 'htl-hakone-onsen', 'ROTEN-SUITE', 'Open-Air Rotenburo Suite', 'Private mineral hot-spring bath on a cedar deck facing the valley.', 2, '1 King Bed', 46, 8, FALSE),
('rt-hakone-forest', 'htl-hakone-onsen', 'FOREST-TWIN', 'Cedar Forest Japanese-Western Room', 'Blend of tatami lounge and twin beds with mountain mist views.', 3, '2 Twin + 1 Futon', 38, 14, FALSE),
('rt-sapporo-park', 'htl-sapporo-odori', 'PARK-DOUBLE', 'Odori Park View Double', 'Warm timber finishes overlooking Odori Park.', 2, '1 Queen Bed', 25, 20, FALSE),
('rt-sapporo-winter', 'htl-sapporo-odori', 'WINTER-SUITE', 'Hokkaido Corner Suite', 'Generous suite with heated floors and espresso bar.', 4, '2 Double Beds', 45, 8, FALSE),
('rt-okinawa-ocean', 'htl-okinawa-naha', 'OCEAN-KING', 'Coral Ocean Balcony King', 'Private oceanfront balcony with sunset views.', 2, '1 King Bed', 35, 22, FALSE),
('rt-okinawa-cabana', 'htl-okinawa-naha', 'POOL-CABANA', 'Poolside Terrace Suite', 'Direct walk-out access to the infinity saltwater pool.', 4, '2 Queen Beds', 50, 6, FALSE),
('rt-kanazawa-garden', 'htl-kanazawa-kenroku', 'GARDEN-TWIN', 'Kenroku Garden Twin', 'Serene twin room with locally crafted Kutani ceramics.', 2, '2 Twin Beds', 30, 15, FALSE),
('rt-kanazawa-tea', 'htl-kanazawa-kenroku', 'TEA-SUITE', 'Tea House Heritage Suite', 'Private tea-ceremony alcove overlooking the moss garden.', 3, '1 King + 1 Futon', 44, 5, FALSE),
('rt-fukuoka-smart', 'htl-fukuoka-hakata', 'SMART-KING', 'Hakata Smart King', 'Compact luxury with ergonomic workspace and rain shower.', 2, '1 King Bed', 24, 30, FALSE),
('rt-fukuoka-exec', 'htl-fukuoka-hakata', 'EXEC-TWIN', 'Executive Sauna Access Twin', 'High-floor twin with complimentary rooftop sauna pass.', 3, '2 Twin Beds', 34, 12, FALSE);

INSERT INTO rate_plans (id, room_type_id, name, board_type, cancellation_type, free_cancel_days_before, free_cancel_cutoff_hour, partial_refund_percent, price_multiplier, tax_rate) VALUES
('rp-tokyo-dlx-flex', 'rt-tokyo-deluxe', 'Flexible Room Only', 'ROOM_ONLY', 'FREE_UNTIL_CUTOFF', 2, 18, 0, 1.0000, 0.1000),
('rp-tokyo-dlx-bfast', 'rt-tokyo-deluxe', 'Breakfast Included (Partial Refund)', 'BREAKFAST', 'PARTIAL_REFUND', 3, 18, 50, 1.1500, 0.1000),
('rp-tokyo-dlx-nonref', 'rt-tokyo-deluxe', 'Advance Saver Non-Refundable', 'ROOM_ONLY', 'NON_REFUNDABLE', 0, 0, 0, 0.8500, 0.1000),
('rp-tokyo-suite-flex', 'rt-tokyo-suite', 'Club Lounge Flexible', 'BREAKFAST', 'FREE_UNTIL_CUTOFF', 2, 18, 0, 1.0000, 0.1000),
('rp-lab-last-room-flex', 'rt-lab-last-room', 'Lab Flexible Rate', 'ROOM_ONLY', 'FREE_UNTIL_CUTOFF', 1, 18, 0, 1.0000, 0.1000),
('rp-kyoto-tatami-flex', 'rt-kyoto-tatami', 'Kaiseki Half-Board Flexible', 'HALF_BOARD', 'FREE_UNTIL_CUTOFF', 3, 18, 0, 1.0000, 0.1000),
('rp-kyoto-hinoki-nonref', 'rt-kyoto-hinoki', 'Gion Retreat Non-Refundable', 'HALF_BOARD', 'NON_REFUNDABLE', 0, 0, 0, 0.8800, 0.1000),
('rp-osaka-river-flex', 'rt-osaka-river', 'Flexible Room Only', 'ROOM_ONLY', 'FREE_UNTIL_CUTOFF', 1, 18, 0, 1.0000, 0.1000),
('rp-osaka-family-partial', 'rt-osaka-family', 'Family Breakfast Saver', 'BREAKFAST', 'PARTIAL_REFUND', 2, 18, 50, 1.1200, 0.1000),
('rp-hakone-roten-flex', 'rt-hakone-roten', 'Onsen Kaiseki Flexible', 'HALF_BOARD', 'FREE_UNTIL_CUTOFF', 3, 18, 0, 1.0000, 0.1000),
('rp-hakone-forest-partial', 'rt-hakone-forest', 'Forest Retreat Partial Refund', 'BREAKFAST', 'PARTIAL_REFUND', 2, 18, 50, 0.9500, 0.1000),
('rp-sapporo-park-flex', 'rt-sapporo-park', 'Flexible Room Only', 'ROOM_ONLY', 'FREE_UNTIL_CUTOFF', 2, 18, 0, 1.0000, 0.1000),
('rp-sapporo-winter-nonref', 'rt-sapporo-winter', 'Winter Early Saver', 'BREAKFAST', 'NON_REFUNDABLE', 0, 0, 0, 0.8500, 0.1000),
('rp-okinawa-ocean-flex', 'rt-okinawa-ocean', 'Island Breakfast Flexible', 'BREAKFAST', 'FREE_UNTIL_CUTOFF', 2, 18, 0, 1.0000, 0.1000),
('rp-okinawa-cabana-partial', 'rt-okinawa-cabana', 'Cabana Partial Refund', 'BREAKFAST', 'PARTIAL_REFUND', 3, 18, 50, 1.1000, 0.1000),
('rp-kanazawa-garden-flex', 'rt-kanazawa-garden', 'Garden Breakfast Flexible', 'BREAKFAST', 'FREE_UNTIL_CUTOFF', 2, 18, 0, 1.0000, 0.1000),
('rp-kanazawa-tea-nonref', 'rt-kanazawa-tea', 'Heritage Non-Refundable', 'HALF_BOARD', 'NON_REFUNDABLE', 0, 0, 0, 0.9000, 0.1000),
('rp-fukuoka-smart-flex', 'rt-fukuoka-smart', 'Flexible Room Only', 'ROOM_ONLY', 'FREE_UNTIL_CUTOFF', 1, 18, 0, 1.0000, 0.1000),
('rp-fukuoka-exec-partial', 'rt-fukuoka-exec', 'Executive Sauna Partial Refund', 'BREAKFAST', 'PARTIAL_REFUND', 2, 18, 50, 1.1000, 0.1000);

-- Generate 90 days of room_inventory starting from CURRENT_DATE.
INSERT INTO room_inventory (id, hotel_id, room_type_id, stay_date, total_rooms, available_rooms, held_rooms, nightly_rate_jpy, version)
WITH RECURSIVE dates(n) AS (
    SELECT 0
    UNION ALL
    SELECT n + 1 FROM dates WHERE n < 89
)
SELECT
    rt.id || '_' || CAST((CURRENT_DATE + d.n) AS VARCHAR(10)),
    rt.hotel_id,
    rt.id,
    CURRENT_DATE + d.n,
    rt.total_rooms,
    CASE
        WHEN rt.is_lab_room = TRUE THEN 1
        WHEN d.n IN (1, 2, 5, 10) AND rt.total_rooms >= 2 THEN 1
        ELSE rt.total_rooms
    END,
    0,
    CASE rt.id
        WHEN 'rt-tokyo-deluxe' THEN 24500.00
        WHEN 'rt-tokyo-suite' THEN 48000.00
        WHEN 'rt-lab-last-room' THEN 32000.00
        WHEN 'rt-kyoto-tatami' THEN 32000.00
        WHEN 'rt-kyoto-hinoki' THEN 56000.00
        WHEN 'rt-osaka-river' THEN 16500.00
        WHEN 'rt-osaka-family' THEN 27000.00
        WHEN 'rt-hakone-roten' THEN 44000.00
        WHEN 'rt-hakone-forest' THEN 29000.00
        WHEN 'rt-sapporo-park' THEN 14800.00
        WHEN 'rt-sapporo-winter' THEN 28500.00
        WHEN 'rt-okinawa-ocean' THEN 23000.00
        WHEN 'rt-okinawa-cabana' THEN 41000.00
        WHEN 'rt-kanazawa-garden' THEN 19500.00
        WHEN 'rt-kanazawa-tea' THEN 38000.00
        WHEN 'rt-fukuoka-smart' THEN 13200.00
        ELSE 21000.00
    END,
    0
FROM room_types rt
CROSS JOIN dates d;

INSERT INTO promotions (code, description, discount_percent, max_discount_jpy, min_nights, active, valid_from, valid_until) VALUES
('RAKUTEN10', 'TabiTravel Welcome 10% Off (up to 15,000 JPY)', 10.00, 15000.00, 1, TRUE, CURRENT_DATE - 30, CURRENT_DATE + 365),
('SAKURA15', 'Seasonal 15% Off (up to 25,000 JPY)', 15.00, 25000.00, 1, TRUE, CURRENT_DATE - 30, CURRENT_DATE + 365),
('EARLYBIRD20', 'Early Bird 20% Off for 2+ Nights (up to 35,000 JPY)', 20.00, 35000.00, 2, TRUE, CURRENT_DATE - 30, CURRENT_DATE + 365);

INSERT INTO fx_rates (currency, rate_from_jpy, scale_digits, captured_at) VALUES
('JPY', 1.000000, 0, CURRENT_TIMESTAMP),
('USD', 0.006600, 2, CURRENT_TIMESTAMP),
('IDR', 104.500000, 0, CURRENT_TIMESTAMP);

INSERT INTO reviews (id, hotel_id, guest_name, rating, title, comment, stayed_at) VALUES
('rev-01', 'htl-tokyo-shinjuku', 'Kenji Watanabe', 4.90, 'Unbeatable Shinjuku skyline', 'Spotless rooms and effortless access to the Yamanote Line. The evening skyline view was unforgettable.', CURRENT_DATE - 14),
('rev-02', 'htl-tokyo-shinjuku', 'Emily Chen', 4.70, 'Seamless check-in and quiet rooms', 'Despite being right in Shinjuku, the triple-glazed windows kept the room whisper quiet.', CURRENT_DATE - 28),
('rev-03', 'htl-kyoto-gion', 'Sora Takahashi', 5.00, 'Authentic hinoki bath bliss', 'Waking up to cedar fragrance and a traditional kaiseki breakfast made our Kyoto trip magical.', CURRENT_DATE - 10),
('rev-04', 'htl-kyoto-gion', 'Marcus Vance', 4.80, 'Peaceful sanctuary in Gion', 'Walking distance to Kiyomizu-dera at dawn before the crowds arrived.', CURRENT_DATE - 21),
('rev-05', 'htl-osaka-namba', 'Yuna Kim', 4.60, 'Best location for street food', 'Stepped right out onto Dotonbori Canal. Staff were super helpful with luggage forwarding.', CURRENT_DATE - 12),
('rev-06', 'htl-osaka-namba', 'Rafi Pratama', 4.50, 'Great value and airport link', 'Direct train from Kansai Airport to Namba made arrival effortless.', CURRENT_DATE - 35),
('rev-07', 'htl-hakone-onsen', 'Aoi Nakamura', 5.00, 'Pure volcanic onsen perfection', 'The private rotenburo overlooking misty cedars was the highlight of our week in Japan.', CURRENT_DATE - 9),
('rev-08', 'htl-hakone-onsen', 'David Miller', 4.85, 'Attentive omotenashi service', 'Every detail from yukata sizing to dinner pacing was thoughtful and warm.', CURRENT_DATE - 19),
('rev-09', 'htl-sapporo-odori', 'Hana Kobayashi', 4.70, 'Fresh Hokkaido seafood breakfast', 'Ikura and grilled salmon at breakfast were incredible, plus underground station access.', CURRENT_DATE - 16),
('rev-10', 'htl-sapporo-odori', 'Liam OConnor', 4.55, 'Cozy winter base', 'Heated floors and crisp views over Odori Park.', CURRENT_DATE - 30),
('rev-11', 'htl-okinawa-naha', 'Mina Sato', 4.75, 'Sunset from the infinity pool', 'Relaxing resort vibe just minutes from Naha Airport.', CURRENT_DATE - 11),
('rev-12', 'htl-okinawa-naha', 'Budi Santoso', 4.60, 'Family-friendly terrace suites', 'Walk-out pool access kept our kids entertained all afternoon.', CURRENT_DATE - 25),
('rev-13', 'htl-kanazawa-kenroku', 'Takumi Ito', 4.85, 'Quiet elegance by Kenrokuen', 'Loved the complimentary bicycles and matcha service in the courtyard.', CURRENT_DATE - 13),
('rev-14', 'htl-kanazawa-kenroku', 'claire Dubois', 4.75, 'Artisan touches everywhere', 'Kutani ceramics and tranquil garden views made it feel like a gallery.', CURRENT_DATE - 27),
('rev-15', 'htl-fukuoka-hakata', 'Daiki Mori', 4.65, 'Rooftop sauna after Shinkansen', 'Two minutes from the bullet train gates and an amazing Finnish sauna on the roof.', CURRENT_DATE - 8),
('rev-16', 'htl-fukuoka-hakata', 'Nadia Kusuma', 4.50, 'Crisp, modern, and convenient', 'Ideal base for exploring Hakata yatai stalls at night.', CURRENT_DATE - 22);
