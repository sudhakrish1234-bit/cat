const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');
const fs = require('fs');

const DB_PATH = path.join(__dirname, 'database.db');
const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');

// ==========================================
// TABLE CREATION
// ==========================================
db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS page_content (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY,
        text TEXT NOT NULL,
        date TEXT NOT NULL,
        timestamp TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS photos (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        type TEXT NOT NULL,
        category TEXT,
        student_name TEXT,
        timestamp TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS videos (
        id TEXT PRIMARY KEY,
        url TEXT NOT NULL,
        original_url TEXT NOT NULL,
        title TEXT NOT NULL,
        timestamp TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS faqs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        topic TEXT NOT NULL,
        keywords TEXT NOT NULL,
        response TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS applications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        grade TEXT NOT NULL,
        document TEXT,
        timestamp TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        created_at TEXT DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES admin_users(id)
    );
`);

// ==========================================
// SEED DEFAULT ADMIN USER
// ==========================================
function seedAdmin() {
    const existing = db.prepare('SELECT id FROM admin_users WHERE username = ?').get('admin');
    if (!existing) {
        const hash = bcrypt.hashSync('Admin@2024', 10);
        db.prepare('INSERT INTO admin_users (username, password_hash) VALUES (?, ?)').run('admin', hash);
        console.log('✅ Default admin user created (admin / Admin@2024)');
    }
}

// ==========================================
// SEED DEFAULT PAGE CONTENT
// ==========================================
function seedDefaultContent() {
    const defaults = {
        home_hero: {
            heroTitle: "Welcome to Your Future Classroom",
            heroSubtitle: "Empowering minds, shaping the future. Experience a dynamic educational environment designed to foster creativity, critical thinking, and lifelong learning."
        },
        about_page: {
            title: "About Us",
            subtitle: "Nurturing Excellence Since 1995",
            paragraphs: [
                "At Edutopia, we believe that education is the ultimate catalyst for progress. Our institution was founded with a singular vision: to create an environment where intellectual curiosity meets rigorous academic standards.",
                "We provide a state-of-the-art classroom experience that integrates modern technology with time-tested pedagogical methods. Our dedicated faculty members are not just teachers; they are mentors who guide students through their formative years, ensuring holistic development from all perspectives.",
                "We aim to impart education that produces global citizens who are intellectually agile, culturally adaptable, and socially responsible."
            ],
            features: [
                "Innovative & Future-Ready Curriculum",
                "Highly Experienced & Caring Faculty",
                "Focus on Character Building & Leadership",
                "Modern & Stimulating Infrastructure"
            ]
        },
        principal_page: {
            name: "Dr. Sarah Jenkins",
            title: "Principal, Edutopia",
            quote: "Education is not the filling of a pail, but the lighting of a fire.",
            paragraphs: [
                "Welcome to Edutopia. It is with immense pride that I invite you to explore our vibrant academic community. At Edutopia, we believe that every student has unparalleled potential waiting to be unlocked.",
                "Our dedicated faculty and staff work tirelessly to cultivate a learning atmosphere that not only challenges our students academically but also supports them emotionally and socially. We focus on holistic development, ensuring our students are prepared for the complexities of the modern world.",
                "In a rapidly changing landscape, our vibrant curriculum adapts to equip students with critical thinking skills, creativity, and resilience. We are deeply committed to providing personalized attention, fostering an inclusive environment where every voice is heard and valued.",
                "Thank you for considering Edutopia for your child's educational journey. We look forward to partnering with you in shaping their bright future."
            ]
        },
        admission_page: {
            title: "Admissions",
            subtitle: "Ready to join our diverse community of lifelong learners?",
            processTitle: "The Application Process",
            steps: [
                { label: "Submit Form", description: "Use the application form to submit your details and necessary documents." },
                { label: "Interview", description: "Shortlisted applicants will be invited to a brief interactive session." },
                { label: "Enrollment", description: "If selected, you'll receive guidance to complete your enrollment." }
            ]
        },
        testimonials: [
            { name: "Sarah Jenkins", role: "Parent of a 5th Grader", text: "Edutopia has truly transformed the way my child views learning. The innovative labs and dedicated faculty make all the difference. We couldn't be happier with our choice!" },
            { name: "Michael Chen", role: "Alumni, Class of '24", text: "The AI Lab and the focus on modern technology prepared me perfectly for my university studies. Edutopia didn't just teach me, it inspired me to pursue my dreams." },
            { name: "Elena Rodriguez", role: "Parent", text: "Every morning my son is excited to go to school. The balance between academics and extracurriculars like the chapel and playground is exceptional." }
        ]
    };

    const insertContent = db.prepare('INSERT OR IGNORE INTO page_content (key, value) VALUES (?, ?)');
    for (const [key, value] of Object.entries(defaults)) {
        insertContent.run(key, JSON.stringify(value));
    }
}

// ==========================================
// MIGRATE EXISTING JSON DATA
// ==========================================
function migrateJsonData() {
    const dataDir = path.join(__dirname, 'data');

    // Migrate content.json
    try {
        const contentFile = path.join(dataDir, 'content.json');
        if (fs.existsSync(contentFile)) {
            const data = JSON.parse(fs.readFileSync(contentFile, 'utf8'));
            if (data.heroTitle || data.heroSubtitle) {
                db.prepare('INSERT OR IGNORE INTO page_content (key, value, updated_at) VALUES (?, ?, datetime(\'now\'))').run('home_hero', JSON.stringify(data));
                console.log('  ✅ Migrated content.json → home_hero');
            }
        }
    } catch (e) { console.log('  ⚠️ Skipped content.json migration:', e.message); }

    // Migrate events.json
    try {
        const eventsFile = path.join(dataDir, 'events.json');
        if (fs.existsSync(eventsFile)) {
            const events = JSON.parse(fs.readFileSync(eventsFile, 'utf8'));
            const insert = db.prepare('INSERT OR IGNORE INTO events (id, text, date, timestamp) VALUES (?, ?, ?, ?)');
            for (const evt of events) {
                insert.run(evt.id, evt.text, evt.date, evt.timestamp || new Date().toISOString());
            }
            console.log(`  ✅ Migrated ${events.length} events`);
        }
    } catch (e) { console.log('  ⚠️ Skipped events.json migration:', e.message); }

    // Migrate faq.json
    try {
        const faqFile = path.join(dataDir, 'faq.json');
        if (fs.existsSync(faqFile)) {
            const faqs = JSON.parse(fs.readFileSync(faqFile, 'utf8'));
            const existingCount = db.prepare('SELECT COUNT(*) as cnt FROM faqs').get().cnt;
            if (existingCount === 0) {
                const insert = db.prepare('INSERT INTO faqs (topic, keywords, response) VALUES (?, ?, ?)');
                for (const faq of faqs) {
                    insert.run(faq.topic, JSON.stringify(faq.keywords), faq.response);
                }
                console.log(`  ✅ Migrated ${faqs.length} FAQs`);
            }
        }
    } catch (e) { console.log('  ⚠️ Skipped faq.json migration:', e.message); }

    // Migrate infra-photos.json
    try {
        const infraFile = path.join(dataDir, 'infra-photos.json');
        if (fs.existsSync(infraFile)) {
            const photos = JSON.parse(fs.readFileSync(infraFile, 'utf8'));
            const insert = db.prepare('INSERT OR IGNORE INTO photos (id, filename, type, category, timestamp) VALUES (?, ?, ?, ?, ?)');
            for (const p of photos) {
                insert.run(p.id, p.filename, 'infra', p.category, p.timestamp || new Date().toISOString());
            }
            console.log(`  ✅ Migrated ${photos.length} infra photos`);
        }
    } catch (e) { console.log('  ⚠️ Skipped infra-photos.json migration:', e.message); }

    // Migrate pillars.json
    try {
        const pillarsFile = path.join(dataDir, 'pillars.json');
        if (fs.existsSync(pillarsFile)) {
            const photos = JSON.parse(fs.readFileSync(pillarsFile, 'utf8'));
            const insert = db.prepare('INSERT OR IGNORE INTO photos (id, filename, type, timestamp) VALUES (?, ?, ?, ?)');
            for (const p of photos) {
                insert.run(p.id, p.filename, 'pillar', p.timestamp || new Date().toISOString());
            }
            console.log(`  ✅ Migrated ${photos.length} pillar photos`);
        }
    } catch (e) { console.log('  ⚠️ Skipped pillars.json migration:', e.message); }

    // Migrate gems.json
    try {
        const gemsFile = path.join(dataDir, 'gems.json');
        if (fs.existsSync(gemsFile)) {
            const photos = JSON.parse(fs.readFileSync(gemsFile, 'utf8'));
            const insert = db.prepare('INSERT OR IGNORE INTO photos (id, filename, type, student_name, timestamp) VALUES (?, ?, ?, ?, ?)');
            for (const p of photos) {
                insert.run(p.id, p.filename, 'gem', p.studentName || 'Student', p.timestamp || new Date().toISOString());
            }
            console.log(`  ✅ Migrated ${photos.length} gems photos`);
        }
    } catch (e) { console.log('  ⚠️ Skipped gems.json migration:', e.message); }

    // Migrate videos.json
    try {
        const videosFile = path.join(dataDir, 'videos.json');
        if (fs.existsSync(videosFile)) {
            const videos = JSON.parse(fs.readFileSync(videosFile, 'utf8'));
            const insert = db.prepare('INSERT OR IGNORE INTO videos (id, url, original_url, title, timestamp) VALUES (?, ?, ?, ?, ?)');
            for (const v of videos) {
                insert.run(v.id, v.url, v.originalUrl || v.url, v.title || 'Video', v.timestamp || new Date().toISOString());
            }
            console.log(`  ✅ Migrated ${videos.length} videos`);
        }
    } catch (e) { console.log('  ⚠️ Skipped videos.json migration:', e.message); }
}

// ==========================================
// INITIALIZATION
// ==========================================
function initialize() {
    console.log('🗄️  Initializing database...');
    seedAdmin();
    seedDefaultContent();
    migrateJsonData();
    console.log('🗄️  Database ready!');
}

initialize();

// ==========================================
// EXPORTS
// ==========================================
module.exports = {
    db,

    // --- Auth ---
    verifyLogin(username, password) {
        const user = db.prepare('SELECT * FROM admin_users WHERE username = ?').get(username);
        if (!user) return null;
        if (!bcrypt.compareSync(password, user.password_hash)) return null;
        // Generate session token
        const crypto = require('crypto');
        const token = crypto.randomBytes(32).toString('hex');
        db.prepare('INSERT INTO sessions (token, user_id) VALUES (?, ?)').run(token, user.id);
        return { token, userId: user.id, username: user.username };
    },

    verifyToken(token) {
        return db.prepare('SELECT s.*, u.username FROM sessions s JOIN admin_users u ON s.user_id = u.id WHERE s.token = ?').get(token);
    },

    deleteToken(token) {
        db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    },

    changePassword(userId, oldPassword, newPassword) {
        const user = db.prepare('SELECT * FROM admin_users WHERE id = ?').get(userId);
        if (!user) return { success: false, error: 'User not found' };
        if (!bcrypt.compareSync(oldPassword, user.password_hash)) return { success: false, error: 'Current password is incorrect' };
        const hash = bcrypt.hashSync(newPassword, 10);
        db.prepare('UPDATE admin_users SET password_hash = ? WHERE id = ?').run(hash, userId);
        // Invalidate all sessions for this user
        db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
        return { success: true };
    },

    // --- Page Content ---
    getContent(key) {
        const row = db.prepare('SELECT value FROM page_content WHERE key = ?').get(key);
        return row ? JSON.parse(row.value) : null;
    },

    setContent(key, value) {
        db.prepare('INSERT OR REPLACE INTO page_content (key, value, updated_at) VALUES (?, ?, datetime(\'now\'))').run(key, JSON.stringify(value));
    },

    getAllContent() {
        const rows = db.prepare('SELECT key, value FROM page_content').all();
        const result = {};
        for (const row of rows) {
            result[row.key] = JSON.parse(row.value);
        }
        return result;
    },

    // --- Events ---
    getEvents() {
        return db.prepare('SELECT * FROM events ORDER BY date ASC').all();
    },

    addEvent(text, date) {
        const id = Date.now().toString();
        const timestamp = new Date().toISOString();
        db.prepare('INSERT INTO events (id, text, date, timestamp) VALUES (?, ?, ?, ?)').run(id, text, date, timestamp);
        return { id, text, date, timestamp };
    },

    deleteEvent(id) {
        db.prepare('DELETE FROM events WHERE id = ?').run(id);
    },

    // --- Gallery Photos ---
    getGalleryPhotos() {
        const photosDir = path.join(__dirname, 'photos');
        try {
            return fs.readdirSync(photosDir).filter(f => !f.startsWith('.'));
        } catch (e) {
            return [];
        }
    },

    // --- Infrastructure Photos ---
    getInfraPhotos() {
        return db.prepare("SELECT * FROM photos WHERE type = 'infra' ORDER BY timestamp DESC").all();
    },

    addInfraPhoto(filename, category) {
        const id = Date.now().toString();
        const timestamp = new Date().toISOString();
        db.prepare('INSERT INTO photos (id, filename, type, category, timestamp) VALUES (?, ?, ?, ?, ?)').run(id, filename, 'infra', category, timestamp);
        return { id, filename, category, timestamp };
    },

    deleteInfraPhoto(id) {
        const photo = db.prepare("SELECT * FROM photos WHERE id = ? AND type = 'infra'").get(id);
        if (photo) {
            db.prepare('DELETE FROM photos WHERE id = ?').run(id);
            try { fs.unlinkSync(path.join(__dirname, 'photos', photo.filename)); } catch (e) {}
        }
        return photo;
    },

    // --- Pillars ---
    getPillars() {
        return db.prepare("SELECT * FROM photos WHERE type = 'pillar' ORDER BY timestamp DESC").all();
    },

    addPillar(filename) {
        const id = Date.now().toString();
        const timestamp = new Date().toISOString();
        db.prepare('INSERT INTO photos (id, filename, type, timestamp) VALUES (?, ?, ?, ?)').run(id, filename, 'pillar', timestamp);
        return { id, filename, timestamp };
    },

    deletePillar(id) {
        const photo = db.prepare("SELECT * FROM photos WHERE id = ? AND type = 'pillar'").get(id);
        if (photo) {
            db.prepare('DELETE FROM photos WHERE id = ?').run(id);
            try { fs.unlinkSync(path.join(__dirname, 'photos', photo.filename)); } catch (e) {}
        }
        return photo;
    },

    // --- Gems ---
    getGems() {
        return db.prepare("SELECT * FROM photos WHERE type = 'gem' ORDER BY timestamp DESC").all();
    },

    addGem(filename, studentName) {
        const id = Date.now().toString();
        const timestamp = new Date().toISOString();
        db.prepare('INSERT INTO photos (id, filename, type, student_name, timestamp) VALUES (?, ?, ?, ?, ?)').run(id, filename, 'gem', studentName, timestamp);
        return { id, filename, studentName, timestamp };
    },

    deleteGem(id) {
        const photo = db.prepare("SELECT * FROM photos WHERE id = ? AND type = 'gem'").get(id);
        if (photo) {
            db.prepare('DELETE FROM photos WHERE id = ?').run(id);
            try { fs.unlinkSync(path.join(__dirname, 'photos', photo.filename)); } catch (e) {}
        }
        return photo;
    },

    // --- Alumni ---
    getAlumni() {
        return db.prepare("SELECT * FROM photos WHERE type = 'alumni' ORDER BY timestamp DESC").all();
    },

    addAlumni(filename, name, achievement) {
        const id = Date.now().toString();
        const timestamp = new Date().toISOString();
        db.prepare('INSERT INTO photos (id, filename, type, student_name, category, timestamp) VALUES (?, ?, ?, ?, ?, ?)').run(id, filename, 'alumni', name, achievement, timestamp);
        return { id, filename, name, achievement, timestamp };
    },

    deleteAlumni(id) {
        const photo = db.prepare("SELECT * FROM photos WHERE id = ? AND type = 'alumni'").get(id);
        if (photo) {
            db.prepare('DELETE FROM photos WHERE id = ?').run(id);
            try { fs.unlinkSync(path.join(__dirname, 'photos', photo.filename)); } catch (e) {}
        }
        return photo;
    },

    // --- Videos ---
    getVideos() {
        return db.prepare('SELECT * FROM videos ORDER BY timestamp DESC').all();
    },

    addVideo(url, originalUrl, title) {
        const id = Date.now().toString();
        const timestamp = new Date().toISOString();
        db.prepare('INSERT INTO videos (id, url, original_url, title, timestamp) VALUES (?, ?, ?, ?, ?)').run(id, url, originalUrl, title, timestamp);
        return { id, url, originalUrl, title, timestamp };
    },

    deleteVideo(id) {
        db.prepare('DELETE FROM videos WHERE id = ?').run(id);
    },

    // --- FAQs ---
    getFaqs() {
        const rows = db.prepare('SELECT * FROM faqs ORDER BY id ASC').all();
        return rows.map(r => ({ ...r, keywords: JSON.parse(r.keywords) }));
    },

    addFaq(topic, keywords, response) {
        db.prepare('INSERT INTO faqs (topic, keywords, response) VALUES (?, ?, ?)').run(topic, JSON.stringify(keywords), response);
        return { topic, keywords, response };
    },

    deleteFaq(topic) {
        db.prepare('DELETE FROM faqs WHERE topic = ?').run(topic);
    },

    // --- Applications ---
    getApplications() {
        return db.prepare('SELECT * FROM applications ORDER BY timestamp DESC').all();
    },

    addApplication(name, email, phone, grade, document) {
        const timestamp = new Date().toISOString();
        db.prepare('INSERT INTO applications (name, email, phone, grade, document, timestamp) VALUES (?, ?, ?, ?, ?, ?)').run(name, email, phone, grade, document, timestamp);
        return { name, email, phone, grade, document, timestamp };
    }
};
