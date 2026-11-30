

import hashlib
import os
import sqlite3
import json

DB_PATH = os.environ.get("DB_PATH", "locallens.db")


def _seed_hash(password: str, salt: str) -> str:
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=15.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA busy_timeout=15000;")
    conn.execute("PRAGMA synchronous=NORMAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    conn = get_db()
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS cities (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            state TEXT NOT NULL,
            local_name TEXT NOT NULL,
            local_language TEXT NOT NULL,
            local_lang_code TEXT NOT NULL,
            tip TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS fare_benchmarks (
            id TEXT PRIMARY KEY,
            city_id TEXT NOT NULL,
            from_place TEXT NOT NULL,
            to_place TEXT NOT NULL,
            mode TEXT NOT NULL,
            distance_km REAL NOT NULL,
            duration_min INTEGER NOT NULL,
            fare_min INTEGER NOT NULL,
            fare_max INTEGER NOT NULL,
            metro_fare INTEGER,
            base_meter INTEGER NOT NULL,
            per_km INTEGER NOT NULL,
            traffic_buffer TEXT NOT NULL,
            source_type TEXT NOT NULL,
            sample_count INTEGER NOT NULL,
            updated_label TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS nearby_essentials (
            id TEXT PRIMARY KEY,
            city_id TEXT NOT NULL,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            distance_label TEXT NOT NULL,
            area TEXT NOT NULL,
            hours_note TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS price_alerts (
            id TEXT PRIMARY KEY,
            city_id TEXT NOT NULL,
            category TEXT NOT NULL,
            route_or_item TEXT NOT NULL,
            quoted_amount INTEGER NOT NULL,
            benchmark_range TEXT NOT NULL,
            notes TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Reported',
            confirmations INTEGER NOT NULL DEFAULT 1,
            flags INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS user_preferences (
            id TEXT PRIMARY KEY,
            preferred_language TEXT NOT NULL,
            secondary_languages TEXT NOT NULL,
            selected_city_id TEXT NOT NULL,
            favourite_cities TEXT NOT NULL,
            saved_routes TEXT NOT NULL,
            speech_rate REAL NOT NULL DEFAULT 0.92
        );

        CREATE TABLE IF NOT EXISTS translation_sessions (
            id TEXT PRIMARY KEY,
            from_lang TEXT NOT NULL,
            to_lang TEXT NOT NULL,
            original_text TEXT NOT NULL,
            translated_text TEXT,
            success INTEGER DEFAULT 0,
            error_msg TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE NOT NULL,
            display_name TEXT NOT NULL,
            home_city TEXT NOT NULL,
            preferred_language TEXT NOT NULL DEFAULT 'hi-IN',
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL,
            avatar_url TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS saved_routes (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            city_id TEXT NOT NULL,
            from_place TEXT NOT NULL,
            to_place TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS voice_history (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            from_lang TEXT NOT NULL,
            to_lang TEXT NOT NULL,
            original_text TEXT NOT NULL,
            translated_text TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS local_assistant_logs (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            city_id TEXT NOT NULL,
            question TEXT NOT NULL,
            answer_title TEXT NOT NULL,
            detail TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS friend_connections (
            id TEXT PRIMARY KEY,
            requester_id TEXT NOT NULL,
            recipient_id TEXT NOT NULL,
            relation_type TEXT NOT NULL DEFAULT 'Friend',
            status TEXT NOT NULL DEFAULT 'pending',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS communities (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            city_id TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT NOT NULL,
            created_by TEXT NOT NULL,
            member_count INTEGER NOT NULL DEFAULT 1,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS community_members (
            community_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            joined_at TEXT NOT NULL,
            PRIMARY KEY (community_id, user_id)
        );

        CREATE TABLE IF NOT EXISTS community_posts (
            id TEXT PRIMARY KEY,
            community_id TEXT NOT NULL,
            author_id TEXT NOT NULL,
            author_name TEXT NOT NULL,
            title TEXT NOT NULL,
            body TEXT NOT NULL,
            is_question INTEGER NOT NULL DEFAULT 1,
            upvotes INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS post_upvotes (
            post_id TEXT NOT NULL,
            user_id TEXT NOT NULL,
            created_at TEXT NOT NULL,
            PRIMARY KEY (post_id, user_id)
        );

        CREATE TABLE IF NOT EXISTS quick_phrases (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            subtitle TEXT NOT NULL,
            text TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'Auto'
        );
        """
    )

    # Seed cities
    cities = [
        (
            "pune",
            "Pune",
            "Maharashtra",
            "पुणे",
            "Marathi",
            "mr-IN",
            "In Pune, auto-rickshaws use 1.5x night tariff between 12:00 AM and 5:00 AM. Always check city-wise benchmarks before boarding.",
        ),
        (
            "mumbai",
            "Mumbai",
            "Maharashtra",
            "मुंबई",
            "Marathi",
            "mr-IN",
            "In Mumbai, kaali-peeli taxis and autos strictly follow meter tariff cards. Prepaid booths are available at CST and LTT.",
        ),
        (
            "ahmedabad",
            "Ahmedabad",
            "Gujarat",
            "અમદાવાદ",
            "Gujarati",
            "gu-IN",
            "In Ahmedabad, AMTS/BRTS buses and shared autos are widely available near Kalupur Railway Station.",
        ),
        (
            "bengaluru",
            "Bengaluru",
            "Karnataka",
            "ಬೆಂಗಳೂರು",
            "Kannada",
            "kn-IN",
            "In Bengaluru, minimum auto fare is ₹30 for the first 2 km. Use Namma Metro Purple/Green lines to skip junction traffic.",
        ),
    ]
    conn.executemany("INSERT OR IGNORE INTO cities VALUES (?,?,?,?,?,?,?)", cities)

    # Seed fare benchmarks
    fares = [
        (
            "fare-pune-1",
            "pune",
            "Pune Station",
            "Dagdusheth Temple",
            "Auto",
            3.4,
            12,
            60,
            80,
            20,
            25,
            17,
            "₹0 – ₹15",
            "RTO Meter Tariff + Local Observations",
            18,
            "Updated 12m ago",
        ),
        (
            "fare-pune-2",
            "pune",
            "Pune Station",
            "University Gate",
            "Auto",
            5.0,
            15,
            80,
            110,
            30,
            25,
            17,
            "₹0 – ₹25",
            "RTO Meter Tariff + Local Observations",
            24,
            "Updated 20m ago",
        ),
        (
            "fare-pune-3",
            "pune",
            "Pune Station",
            "Kothrud Stand",
            "Auto",
            7.2,
            24,
            120,
            150,
            40,
            25,
            17,
            "₹10 – ₹30",
            "RTO Meter Tariff + Local Observations",
            15,
            "Updated 25m ago",
        ),
        (
            "fare-pune-4",
            "pune",
            "Pune Station",
            "Hinjewadi Phase 1",
            "Auto",
            17.5,
            45,
            280,
            350,
            None,
            25,
            17,
            "₹25 – ₹50",
            "Local Observations",
            9,
            "Updated 1h ago",
        ),
        (
            "fare-mumbai-1",
            "mumbai",
            "Mumbai CST",
            "Dadar",
            "Taxi / Auto",
            9.5,
            28,
            140,
            180,
            20,
            28,
            19,
            "₹15 – ₹30",
            "Mumbai Meter Tariff",
            21,
            "Updated 18m ago",
        ),
        (
            "fare-ahmedabad-1",
            "ahmedabad",
            "Kalupur Station",
            "Navrangpura",
            "Auto",
            5.8,
            18,
            70,
            95,
            20,
            18,
            13,
            "₹0 – ₹15",
            "Ahmedabad Meter Estimate",
            14,
            "Updated 30m ago",
        ),
        (
            "fare-bengaluru-1",
            "bengaluru",
            "Majestic Station",
            "Indiranagar",
            "Auto",
            8.4,
            28,
            120,
            155,
            30,
            30,
            15,
            "₹10 – ₹25",
            "Bengaluru Meter + Metro",
            19,
            "Updated 15m ago",
        ),
    ]
    conn.executemany(
        "INSERT OR IGNORE INTO fare_benchmarks VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        fares,
    )

    # Seed nearby essentials
    essentials = [
        ("ess-1", "pune", "SBI ATM", "ATM", "120m", "Station Gate 1", "24 hrs (reported)"),
        ("ess-2", "pune", "Ruby Hall Clinic", "Hospital", "450m", "Sassoon Road", "24 hrs emergency"),
        ("ess-3", "pune", "Mandai Market", "Market", "200m", "Budhwar Peth", "6:00 AM – 9:30 PM"),
        ("ess-4", "pune", "Apollo Pharmacy", "Pharmacy", "180m", "Station Road", "Open till 11:00 PM"),
        ("ess-5", "mumbai", "HDFC ATM", "ATM", "90m", "CST Exit 2", "24 hrs"),
        ("ess-6", "mumbai", "St. George Hospital", "Hospital", "350m", "Fort", "24 hrs"),
        ("ess-7", "ahmedabad", "Civil Hospital", "Hospital", "600m", "Asarwa", "24 hrs"),
        ("ess-8", "bengaluru", "Kempegowda Metro", "Transit", "100m", "Majestic", "5:00 AM – 11:00 PM"),
    ]
    conn.executemany("INSERT OR IGNORE INTO nearby_essentials VALUES (?,?,?,?,?,?,?)", essentials)

    # Seed price alerts
    alerts = [
        (
            "alert-1",
            "pune",
            "Auto",
            "Pune Station → Kothrud Stand",
            300,
            "₹120–₹150",
            "Locally reported observation · City-wise benchmark confirmed by meter tariff.",
            "Verified",
            4,
            0,
            "2026-11-29T08:00:00Z",
        ),
        (
            "alert-2",
            "pune",
            "Station",
            "Platform Exit → Dagdusheth Temple",
            180,
            "₹60–₹80",
            "Multiple travellers flagged flat-rate quote outside gate 2.",
            "Under Review",
            2,
            1,
            "2026-11-29T07:20:00Z",
        ),
        (
            "alert-3",
            "pune",
            "Vegetables",
            "Mandai Market · Tomatoes (1 kg)",
            80,
            "₹35–₹45",
            "City-wise benchmark updated from morning mandi rates.",
            "Reported",
            1,
            0,
            "2026-11-29T06:30:00Z",
        ),
        (
            "alert-4",
            "pune",
            "Kirana",
            "Station Road · Mineral Water (1L)",
            35,
            "₹20 (MRP)",
            "Check MRP printed on bottle cap before paying.",
            "Verified",
            3,
            0,
            "2026-11-29T05:15:00Z",
        ),
        (
            "alert-5",
            "pune",
            "Bus",
            "PMPML Airport Shuttle Quote",
            150,
            "₹50–₹75",
            "Official AC bus ticket is ₹50–₹75 from Station bus bay.",
            "Verified",
            5,
            0,
            "2026-11-28T18:00:00Z",
        ),
    ]
    conn.executemany(
        "INSERT OR IGNORE INTO price_alerts VALUES (?,?,?,?,?,?,?,?,?,?,?)", alerts
    )

    # Seed default user preferences
    conn.execute(
        """
        INSERT OR IGNORE INTO user_preferences VALUES (?,?,?,?,?,?,?)
        """,
        (
            "default-user",
            "hi-IN",
            json.dumps(["gu-IN", "en-IN"]),
            "pune",
            json.dumps(["Pune", "Mumbai", "Ahmedabad"]),
            json.dumps(["Pune Station → University Gate", "Pune Station → Dagdusheth Temple"]),
            0.92,
        ),
    )

    # Seed demo users (password: locallens123)
    demo_users = [
        ("user-aarav", "aarav", "Aarav Patel", "Ahmedabad", "gu-IN", _seed_hash("locallens123", "salt_aarav_01"), "2026-11-28T09:00:00Z", ""),
        ("user-diya", "diya", "Diya Patel", "Ahmedabad", "gu-IN", _seed_hash("locallens123", "salt_diya_02"), "2026-11-28T09:05:00Z", ""),
        ("user-shankar", "shankar", "Shankar Dada", "Pune", "mr-IN", _seed_hash("locallens123", "salt_shankar_03"), "2026-11-28T09:10:00Z", ""),
    ]
    try:
        conn.execute("ALTER TABLE users ADD COLUMN avatar_url TEXT NOT NULL DEFAULT ''")
    except sqlite3.OperationalError:
        pass
    conn.executemany("INSERT OR IGNORE INTO users VALUES (?,?,?,?,?,?,?,?)", demo_users)

    # Seed user preferences for demo users
    for uid, lang, city in [("user-aarav", "gu-IN", "pune"), ("user-diya", "gu-IN", "pune"), ("user-shankar", "mr-IN", "pune")]:
        conn.execute(
            "INSERT OR IGNORE INTO user_preferences VALUES (?,?,?,?,?,?,?)",
            (uid, lang, json.dumps(["hi-IN", "en-IN"]), city, json.dumps(["Pune", "Mumbai"]), json.dumps(["Pune Station → University Gate"]), 0.92),
        )

    # Seed saved routes
    conn.executemany(
        "INSERT OR IGNORE INTO saved_routes VALUES (?,?,?,?,?,?,?)",
        [
            ("route-1", "user-aarav", "pune", "Pune Station", "University Gate", "Morning college commute — fair auto ₹80–₹110", "2026-11-28T10:00:00Z"),
            ("route-2", "user-aarav", "pune", "Pune Station", "Dagdusheth Temple", "Family visit — ₹60–₹80 by meter", "2026-11-28T11:00:00Z"),
        ],
    )

    # Seed voice history (text + timestamps only, no raw audio)
    conn.executemany(
        "INSERT OR IGNORE INTO voice_history VALUES (?,?,?,?,?,?,?)",
        [
            ("vh-1", "user-aarav", "hi-IN", "mr-IN", "Bhaiya, University Gate tak meter se kitna hoga?", "दादा, युनिव्हर्सिटी गेटपर्यंत मीटरने किती होईल?", "2026-11-29T07:15:00Z"),
            ("vh-2", "user-aarav", "gu-IN", "mr-IN", "Station thi Dagdusheth Mandir ketla thase?", "स्टेशनपासून दगडूशेठ मंदिरापर्यंत किती होतील?", "2026-11-29T08:30:00Z"),
        ],
    )

    # Seed friend & family connections
    conn.executemany(
        "INSERT OR IGNORE INTO friend_connections VALUES (?,?,?,?,?,?)",
        [
            ("conn-1", "user-aarav", "user-diya", "Family", "accepted", "2026-11-28T12:00:00Z"),
            ("conn-2", "user-aarav", "user-shankar", "Local Guide", "accepted", "2026-11-28T12:30:00Z"),
        ],
    )

    # Seed communities & Q&A posts
    conn.executemany(
        "INSERT OR IGNORE INTO communities VALUES (?,?,?,?,?,?,?,?)",
        [
            ("comm-pune-students", "Pune Students & Travellers", "pune", "Students", "Safe auto fares, hostel routes, and Marathi quick phrases for outstation students.", "user-aarav", 24, "2026-11-27T10:00:00Z"),
            ("comm-guj-mh-family", "Gujarat → Maharashtra Family Circle", "pune", "Family", "Family-friendly temple routes, medical stores, and honest market rates.", "user-diya", 18, "2026-11-27T11:00:00Z"),
            ("comm-mumbai-rail", "Mumbai Rail & Auto Watch", "mumbai", "Commuters", "Prepaid taxi booths, kaali-peeli meter rules, and local station exits.", "user-shankar", 31, "2026-11-27T12:00:00Z"),
        ],
    )
    conn.executemany(
        "INSERT OR IGNORE INTO community_members VALUES (?,?,?)",
        [
            ("comm-pune-students", "user-aarav", "2026-11-27T10:00:00Z"),
            ("comm-guj-mh-family", "user-aarav", "2026-11-27T11:00:00Z"),
            ("comm-guj-mh-family", "user-diya", "2026-11-27T11:00:00Z"),
        ],
    )
    conn.executemany(
        "INSERT OR IGNORE INTO community_posts VALUES (?,?,?,?,?,?,?,?,?)",
        [
            ("post-1", "comm-pune-students", "user-aarav", "Aarav Patel", "Best gate to get a meter auto at Pune Station?", "Gate 1 prepaid stand drivers usually agree to meter for University Road (₹80–₹110).", 1, 7, "2026-11-29T06:00:00Z"),
            ("post-2", "comm-guj-mh-family", "user-shankar", "Shankar Dada", "Tip for senior citizens visiting Dagdusheth Temple", "Ask for Appa Balwant Chowk drop-off — flat ₹70 by meter from Pune Station.", 0, 11, "2026-11-29T07:00:00Z"),
        ],
    )

    conn.executemany(
        "INSERT OR IGNORE INTO quick_phrases VALUES (?,?,?,?,?)",
        [
            ("qp-1", "Meter se chalo", "Go by meter", "Meter se chalo, bhaiya.", "Auto"),
            ("qp-2", "Yahan roko", "Stop here", "Yahan rok dijiye, dhanyawad.", "Auto"),
            ("qp-3", "Kitna hua?", "How much is it?", "Bhaiya, iska sahi daam kitna hua?", "Market"),
            ("qp-4", "Gate 1 kahan hai?", "Where is Gate 1?", "Station ka Gate 1 kis taraf hai?", "Station"),
        ],
    )

    conn.commit()
    conn.close()
