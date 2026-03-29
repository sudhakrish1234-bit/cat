const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const database = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/photos', express.static(path.join(__dirname, 'photos')));
app.use('/applications', express.static(path.join(__dirname, 'applications')));

// Multer storage for photos
const photoStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, 'photos'));
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const uploadPhoto = multer({ storage: photoStorage });

// Multer storage for applications
const appStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, path.join(__dirname, 'applications'));
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-application' + path.extname(file.originalname));
    }
});
const uploadApp = multer({ storage: appStorage });

// ==========================================
// AUTHENTICATION
// ==========================================
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const result = database.verifyLogin(username, password);
    if (result) {
        res.json({ token: result.token, message: 'Logged in successfully' });
    } else {
        res.status(401).json({ error: 'Invalid credentials' });
    }
});

app.post('/api/logout', (req, res) => {
    const authHeader = req.headers.authorization;
    if (authHeader) {
        const token = authHeader.split(' ')[1];
        database.deleteToken(token);
    }
    res.json({ message: 'Logged out successfully' });
});

// Auth middleware — protect POST, PUT, DELETE on /api/* (except login, applications, chat)
app.use('/api', (req, res, next) => {
    const unprotectedRoutes = ['/login', '/applications', '/chat'];
    if (['POST', 'PUT', 'DELETE'].includes(req.method) && !unprotectedRoutes.some(route => req.path.startsWith(route))) {
        const authHeader = req.headers.authorization;
        if (authHeader) {
            const token = authHeader.split(' ')[1];
            const session = database.verifyToken(token);
            if (session) {
                req.adminUser = session;
                return next();
            }
        }
        return res.status(401).json({ error: 'Unauthorized. Please log in.' });
    } else {
        // For GET requests, optionally attach user info
        const authHeader = req.headers.authorization;
        if (authHeader) {
            const token = authHeader.split(' ')[1];
            const session = database.verifyToken(token);
            if (session) req.adminUser = session;
        }
        next();
    }
});

// Change password
app.put('/api/admin/password', (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!req.adminUser) return res.status(401).json({ error: 'Unauthorized' });
    if (!newPassword || newPassword.length < 6) return res.status(400).json({ error: 'New password must be at least 6 characters' });

    const result = database.changePassword(req.adminUser.user_id, currentPassword, newPassword);
    if (result.success) {
        res.json({ message: 'Password changed successfully. Please log in again.' });
    } else {
        res.status(400).json({ error: result.error });
    }
});

// ==========================================
// CMS CONTENT API
// ==========================================

// Get all content (for admin dashboard)
app.get('/api/content', (req, res) => {
    const allContent = database.getAllContent();
    // For backwards compat, if queried without section, return home_hero fields
    if (allContent.home_hero) {
        res.json({ ...allContent.home_hero, _all: allContent });
    } else {
        res.json({ heroTitle: '', heroSubtitle: '', _all: allContent });
    }
});

// Get content for a specific section
app.get('/api/content/:section', (req, res) => {
    const content = database.getContent(req.params.section);
    if (content) {
        res.json(content);
    } else {
        res.json({});
    }
});

// Update content for a specific section
app.put('/api/content/:section', (req, res) => {
    const section = req.params.section;
    database.setContent(section, req.body);
    res.json({ message: `${section} content updated successfully`, content: req.body });
});

// Legacy: Update home hero (backwards compat)
app.put('/api/content', (req, res) => {
    database.setContent('home_hero', req.body);
    res.json({ message: 'Content updated successfully', content: req.body });
});

// ==========================================
// GALLERY PHOTOS API
// ==========================================
app.get('/api/photos', (req, res) => {
    const photos = database.getGalleryPhotos();
    res.json(photos);
});

app.post('/api/photos', uploadPhoto.single('photo'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    res.json({ message: 'Photo uploaded successfully', filename: req.file.filename });
});

app.delete('/api/photos/:filename', (req, res) => {
    const filename = req.params.filename;
    const filepath = path.join(__dirname, 'photos', filename);

    if (filename.includes('/') || filename.includes('\\')) {
        return res.status(400).json({ error: 'Invalid filename' });
    }

    fs.unlink(filepath, (err) => {
        if (err) {
            if (err.code === 'ENOENT') return res.status(404).json({ error: 'Photo not found' });
            return res.status(500).json({ error: 'Failed to delete photo' });
        }
        res.json({ message: 'Photo deleted successfully' });
    });
});

// ==========================================
// APPLICATION SUBMISSION API
// ==========================================
app.post('/api/applications', uploadApp.single('document'), (req, res) => {
    const data = req.body;
    database.addApplication(data.name, data.email, data.phone, data.grade, req.file ? req.file.filename : null);
    res.json({ message: 'Application submitted successfully!' });
});

app.get('/api/applications', (req, res) => {
    const applications = database.getApplications();
    res.json(applications);
});

// ==========================================
// EVENTS API
// ==========================================
app.get('/api/events', (req, res) => {
    res.json(database.getEvents());
});

app.post('/api/events', (req, res) => {
    const event = database.addEvent(req.body.text, req.body.date);
    res.json({ message: 'Event added', event });
});

app.delete('/api/events/:id', (req, res) => {
    database.deleteEvent(req.params.id);
    res.json({ message: 'Event deleted' });
});

// ==========================================
// INFRASTRUCTURE PHOTOS API
// ==========================================
app.get('/api/infra-photos', (req, res) => {
    res.json(database.getInfraPhotos());
});

app.post('/api/infra-photos', uploadPhoto.single('photo'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const photo = database.addInfraPhoto(req.file.filename, req.body.category);
    res.json({ message: 'Infrastructure photo uploaded successfully', photo });
});

app.delete('/api/infra-photos/:id', (req, res) => {
    const photo = database.deleteInfraPhoto(req.params.id);
    if (photo) {
        res.json({ message: 'Photo deleted' });
    } else {
        res.status(404).json({ error: 'Photo not found' });
    }
});

// ==========================================
// PILLARS OF CARMEL API
// ==========================================
app.get('/api/pillars', (req, res) => {
    res.json(database.getPillars());
});

app.post('/api/pillars', uploadPhoto.single('photo'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const photo = database.addPillar(req.file.filename);
    res.json({ message: 'Pillar photo uploaded successfully', photo });
});

app.delete('/api/pillars/:id', (req, res) => {
    const photo = database.deletePillar(req.params.id);
    if (photo) {
        res.json({ message: 'Pillar photo deleted' });
    } else {
        res.status(404).json({ error: 'Photo not found' });
    }
});

// ==========================================
// GEMS (STUDENTS) API
// ==========================================
app.get('/api/gems', (req, res) => {
    res.json(database.getGems());
});

app.post('/api/gems', uploadPhoto.single('photo'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const photo = database.addGem(req.file.filename, req.body.studentName || 'Gems Student');
    res.json({ message: 'Gems photo uploaded successfully', photo });
});

app.delete('/api/gems/:id', (req, res) => {
    const photo = database.deleteGem(req.params.id);
    if (photo) {
        res.json({ message: 'Gems photo deleted' });
    } else {
        res.status(404).json({ error: 'Photo not found' });
    }
});

// ==========================================
// ALUMNI API
// ==========================================
app.get('/api/alumni', (req, res) => {
    res.json(database.getAlumni());
});

app.post('/api/alumni', uploadPhoto.single('photo'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const photo = database.addAlumni(req.file.filename, req.body.name || 'Alumni', req.body.achievement || '');
    res.json({ message: 'Alumni photo uploaded successfully', photo });
});

app.delete('/api/alumni/:id', (req, res) => {
    const photo = database.deleteAlumni(req.params.id);
    if (photo) {
        res.json({ message: 'Alumni photo deleted' });
    } else {
        res.status(404).json({ error: 'Photo not found' });
    }
});

// ==========================================
// VIDEOS API
// ==========================================
app.get('/api/videos', (req, res) => {
    res.json(database.getVideos());
});

app.post('/api/videos', (req, res) => {
    let url = req.body.url;
    let embedUrl = url;
    if (url.includes('youtube.com/watch?v=')) {
        embedUrl = 'https://www.youtube.com/embed/' + url.split('v=')[1].split('&')[0];
    } else if (url.includes('youtu.be/')) {
        embedUrl = 'https://www.youtube.com/embed/' + url.split('youtu.be/')[1].split('?')[0];
    }

    const video = database.addVideo(embedUrl, url, req.body.title || 'Live Video');
    res.json({ message: 'Video added', video });
});

app.delete('/api/videos/:id', (req, res) => {
    database.deleteVideo(req.params.id);
    res.json({ message: 'Video deleted' });
});

// ==========================================
// CHATBOT FAQ API
// ==========================================
app.get('/api/faqs', (req, res) => {
    res.json(database.getFaqs());
});

app.post('/api/faqs', (req, res) => {
    const keywords = req.body.keywords.split(',').map(k => k.trim()).filter(k => k);
    const faq = database.addFaq(req.body.topic, keywords, req.body.response);
    res.json({ message: 'FAQ added successfully', faq });
});

app.delete('/api/faqs/:topic', (req, res) => {
    const topic = decodeURIComponent(req.params.topic);
    database.deleteFaq(topic);
    res.json({ message: 'FAQ deleted' });
});

app.post('/api/chat', (req, res) => {
    const userMessage = (req.body.message || "").toLowerCase();
    try {
        const faqs = database.getFaqs();
        let bestReply = "I'm sorry, I'm not sure how to help with that. Please contact our front office for more specific details, or try asking in a different way.";

        for (const item of faqs) {
            if (item.keywords.some(keyword => userMessage.includes(keyword.toLowerCase()))) {
                bestReply = item.response;
                break;
            }
        }

        res.json({ reply: bestReply });
    } catch (e) {
        console.error('Chat error:', e);
        res.json({ reply: "Sorry, I encountered an error processing your request." });
    }
});

// ==========================================
// START SERVER
// ==========================================
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
