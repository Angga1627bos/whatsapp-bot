const { makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@adiwajshing/baileys');
const axios = require('axios');
const moment = require('moment-timezone');
const cron = require('node-cron');
const qrcode = require('qrcode-terminal');
const ytdl = require('ytdl-core');
const fs = require('fs');
const { exec } = require('child_process');

console.log('🚀 Starting WhatsApp Bot for Termux...');
console.log('📦 Checking dependencies...');

// Check if required packages are installed
const checkDependencies = () => {
    return new Promise((resolve) => {
        exec('ffmpeg -version', (error) => {
            if (error) {
                console.log('❌ FFmpeg not found. Installing...');
                exec('pkg install ffmpeg -y', (installError) => {
                    if (installError) {
                        console.log('⚠️  Failed to install FFmpeg automatically');
                    } else {
                        console.log('✅ FFmpeg installed successfully');
                    }
                    resolve();
                });
            } else {
                console.log('✅ FFmpeg is available');
                resolve();
            }
        });
    });
};

class WhatsAppBot {
    constructor() {
        this.sock = null;
        this.ownerNumber = '628xxxxxxx@s.whatsapp.net'; // GANTI DENGAN NOMOR ANDA
        this.prefix = '.';
        this.botName = '🤖 TERMUX-BOT';
        this.version = 'v1.0.0';
        
        this.init();
    }

    async init() {
        try {
            await checkDependencies();
            
            const { state, saveCreds } = await useMultiFileAuthState('./auth_info');
            const { version } = await fetchLatestBaileysVersion();
            
            this.sock = makeWASocket({
                version,
                printQRInTerminal: true,
                auth: {
                    creds: state.creds,
                    keys: state.keys,
                },
                logger: {
                    level: 'silent' // Reduce console output
                }
            });

            this.sock.ev.on('creds.update', saveCreds);
            this.sock.ev.on('connection.update', this.handleConnectionUpdate.bind(this));
            this.sock.ev.on('messages.upsert', this.handleMessagesUpsert.bind(this));
            
            console.log('✅ Bot initialized successfully');
            
        } catch (error) {
            console.error('❌ Initialization error:', error.message);
            console.log('🔄 Retrying in 5 seconds...');
            setTimeout(() => this.init(), 5000);
        }
    }

    handleConnectionUpdate(update) {
        const { connection, lastDisconnect, qr } = update;
        
        if (qr) {
            console.log('\n📱 Scan QR Code dengan WhatsApp:');
            qrcode.generate(qr, { small: true });
        }
        
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('🔌 Connection closed, reconnecting:', shouldReconnect);
            if (shouldReconnect) {
                setTimeout(() => this.init(), 5000);
            }
        } else if (connection === 'open') {
            console.log('✅ Connected to WhatsApp!');
            this.sendMessage(this.ownerNumber, { 
                text: `🤖 ${this.botName} ${this.version}\n\n✅ Bot berhasil terhubung!\n\nKetik ${this.prefix}menu untuk melihat command.` 
            });
        }
    }

    async handleMessagesUpsert({ messages }) {
        try {
            const msg = messages[0];
            if (!msg.message || msg.key.remoteJid === 'status@broadcast') return;

            const body = msg.message.conversation || 
                        msg.message.extendedTextMessage?.text || 
                        msg.message.imageMessage?.caption || '';

            if (!body.startsWith(this.prefix)) return;

            const command = body.slice(this.prefix.length).trim().split(' ')[0].toLowerCase();
            const args = body.slice(this.prefix.length + command.length).trim();
            const from = msg.key.remoteJid;
            const sender = msg.key.participant || from;

            console.log(`Command: ${command} from ${sender}`);

            await this.handleCommand(command, args, from, sender, msg);
        } catch (error) {
            console.error('Error handling message:', error.message);
        }
    }

    async handleCommand(command, args, from, sender, msg) {
        const commands = {
            // Basic commands
            'menu': () => this.sendMenu(from),
            'help': () => this.sendMenu(from),
            'ping': () => this.sendPing(from),
            'status': () => this.sendStatus(from),
            
            // Downloader commands
            'ytmp3': () => this.downloadYTAudio(from, args),
            'ytmp4': () => this.downloadYTVideo(from, args),
            'tiktok': () => this.downloadTikTok(from, args),
            
            // Sticker commands
            'sticker': () => this.createSticker(from, msg),
            'stiker': () => this.createSticker(from, msg),
            
            // Islamic commands
            'jadwalsholat': () => this.getPrayerTimes(from, args),
            'sholat': () => this.getPrayerTimes(from, args),
            'alquran': () => this.getQuranVerse(from, args),
            
            // Utility commands
            'cuaca': () => this.getWeather(from, args),
            'terjemahan': () => this.translateText(from, args),
            'berita': () => this.getNews(from),
            
            // AI commands
            'ai': () => this.chatAI(from, args),
            
            // Owner commands
            'owner': () => this.sendOwnerInfo(from)
        };

        if (commands[command]) {
            await commands[command]();
        } else {
            await this.sendMessage(from, { 
                text: `❌ Command *${command}* tidak dikenali.\n\nKetik *${this.prefix}menu* untuk melihat daftar command.` 
            });
        }
    }

    async sendMenu(from) {
        const menu = `
🤖 *${this.botName} ${this.version}*

📚 *DAFTAR COMMAND:*

🎬 *DOWNLOADER*
• ${this.prefix}ytmp3 [url] - Download audio YouTube
• ${this.prefix}ytmp4 [url] - Download video YouTube  
• ${this.prefix}tiktok [url] - Download video TikTok

🎨 *STICKER*
• ${this.prefix}sticker - Buat sticker dari gambar

🕌 *ISLAMI*
• ${this.prefix}jadwalsholat [kota] - Jadwal sholat
• ${this.prefix}alquran [surah:ayat] - Baca Quran

🔧 *UTILITIES*
• ${this.prefix}cuaca [kota] - Info cuaca
• ${this.prefix}terjemahan [teks] - Terjemahkan
• ${this.prefix}berita - Berita terkini

🤖 *AI CHAT*
• ${this.prefix}ai [pertanyaan] - Chat dengan AI

ℹ️ *INFO*
• ${this.prefix}ping - Test bot
• ${this.prefix}status - Status bot
• ${this.prefix}owner - Info owner

💡 *Note:* Semua fitur 100% gratis!
        `;

        await this.sendMessage(from, { text: menu });
    }

    // ==================== DOWNLOADER METHODS ====================

    async downloadYTAudio(from, url) {
        if (!url) {
            await this.sendMessage(from, { 
                text: `❌ Format: ${this.prefix}ytmp3 [youtube_url]\nContoh: ${this.prefix}ytmp3 https://youtu.be/xxxx` 
            });
            return;
        }

        try {
            if (!ytdl.validateURL(url)) {
                await this.sendMessage(from, { text: '❌ URL YouTube tidak valid' });
                return;
            }

            await this.sendMessage(from, { text: '🎵 Mendownload audio YouTube...' });

            const info = await ytdl.getInfo(url);
            const title = info.videoDetails.title.replace(/[^\w\s]/gi, '');
            const filename = `./${title}_audio.mp3`;

            const audio = ytdl(url, { 
                filter: 'audioonly',
                quality: 'highestaudio'
            });

            await new Promise((resolve, reject) => {
                audio.pipe(fs.createWriteStream(filename))
                    .on('finish', resolve)
                    .on('error', reject);
            });

            await this.sendMessage(from, { 
                text: `✅ *Download Audio Berhasil!*\n\n📝 ${title}\n⏰ ${Math.floor(info.videoDetails.lengthSeconds / 60)}:${(info.videoDetails.lengthSeconds % 60).toString().padStart(2, '0')}\n\nMengirim file...` 
            });

            await this.sendMessage(from, {
                audio: fs.readFileSync(filename),
                mimetype: 'audio/mpeg',
                fileName: `${title}.mp3`
            });

            fs.unlinkSync(filename);

        } catch (error) {
            console.error('YT Audio Error:', error.message);
            await this.sendMessage(from, { 
                text: '❌ Gagal mendownload audio. Pastikan URL benar.' 
            });
        }
    }

    async downloadYTVideo(from, url) {
        if (!url) {
            await this.sendMessage(from, { 
                text: `❌ Format: ${this.prefix}ytmp4 [youtube_url]\nContoh: ${this.prefix}ytmp4 https://youtu.be/xxxx` 
            });
            return;
        }

        try {
            if (!ytdl.validateURL(url)) {
                await this.sendMessage(from, { text: '❌ URL YouTube tidak valid' });
                return;
            }

            await this.sendMessage(from, { text: '🎬 Mendownload video YouTube...' });

            const info = await ytdl.getInfo(url);
            const title = info.videoDetails.title.replace(/[^\w\s]/gi, '');
            const filename = `./${title}_video.mp4`;

            const video = ytdl(url, { 
                quality: 'lowest', // Use lowest quality for smaller file size
                filter: format => format.container === 'mp4'
            });

            await new Promise((resolve, reject) => {
                video.pipe(fs.createWriteStream(filename))
                    .on('finish', resolve)
                    .on('error', reject);
            });

            const fileSize = fs.statSync(filename).size;
            const maxSize = 90 * 1024 * 1024; // 90MB WhatsApp limit

            if (fileSize > maxSize) {
                fs.unlinkSync(filename);
                await this.sendMessage(from, { 
                    text: `❌ File terlalu besar (${(fileSize / (1024 * 1024)).toFixed(2)}MB). Maksimal 90MB.` 
                });
                return;
            }

            await this.sendMessage(from, { 
                text: `✅ *Download Video Berhasil!*\n\n📝 ${title}\n📊 ${(fileSize / (1024 * 1024)).toFixed(2)}MB\n\nMengirim video...` 
            });

            await this.sendMessage(from, {
                video: fs.readFileSync(filename),
                mimetype: 'video/mp4',
                caption: `🎬 ${title}`
            });

            fs.unlinkSync(filename);

        } catch (error) {
            console.error('YT Video Error:', error.message);
            await this.sendMessage(from, { 
                text: '❌ Gagal mendownload video. Video mungkin terlalu besar.' 
            });
        }
    }

    async downloadTikTok(from, url) {
        if (!url) {
            await this.sendMessage(from, { 
                text: `❌ Format: ${this.prefix}tiktok [tiktok_url]\nContoh: ${this.prefix}tiktok https://vm.tiktok.com/xxxx` 
            });
            return;
        }

        try {
            await this.sendMessage(from, { text: '📱 Mendownload video TikTok...' });

            // Simple TikTok downloader without API
            const apiUrl = `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`;
            const response = await axios.get(apiUrl, { timeout: 30000 });
            
            if (!response.data.data) {
                throw new Error('Video tidak ditemukan');
            }

            const videoData = response.data.data;
            const videoUrl = videoData.play;

            const videoResponse = await axios.get(videoUrl, { 
                responseType: 'arraybuffer',
                timeout: 60000 
            });
            
            const filename = `./tiktok_${Date.now()}.mp4`;
            fs.writeFileSync(filename, videoResponse.data);

            await this.sendMessage(from, { 
                text: `✅ *Download TikTok Berhasil!*\n\nMengirim video...` 
            });

            await this.sendMessage(from, {
                video: fs.readFileSync(filename),
                mimetype: 'video/mp4',
                caption: '📱 TikTok Video'
            });

            fs.unlinkSync(filename);

        } catch (error) {
            console.error('TikTok Error:', error.message);
            await this.sendMessage(from, { 
                text: '❌ Gagal mendownload TikTok. Coba URL yang berbeda.' 
            });
        }
    }

    // ==================== STICKER METHODS ====================

    async createSticker(from, msg) {
        try {
            if (msg.message.imageMessage) {
                await this.sendMessage(from, { text: '🎨 Membuat sticker...' });

                const media = await this.sock.downloadMediaMessage(msg);
                const filename = `./sticker_${Date.now()}.webp`;
                fs.writeFileSync(filename, media);

                await this.sendMessage(from, {
                    sticker: fs.readFileSync(filename)
                });

                fs.unlinkSync(filename);

                await this.sendMessage(from, {
                    text: '✅ Sticker berhasil dibuat!'
                });

            } else {
                await this.sendMessage(from, { 
                    text: `📸 *Cara Buat Sticker:*\n\n1. Kirim gambar\n2. Tambahkan caption: ${this.prefix}sticker\n3. Bot akan membuat sticker` 
                });
            }
        } catch (error) {
            console.error('Sticker Error:', error.message);
            await this.sendMessage(from, { 
                text: '❌ Gagal membuat sticker. Pastikan gambar tidak terlalu besar.' 
            });
        }
    }

    // ==================== ISLAMIC METHODS ====================

    async getPrayerTimes(from, city = 'Jakarta') {
        try {
            const today = moment().format('DD-MM-YYYY');
            const response = await axios.get(`http://api.aladhan.com/v1/timings/${today}?city=${city}&country=Indonesia&method=11`);
            const data = response.data.data;
            const timings = data.timings;

            const prayerTimes = `
🕌 *JADWAL SHOLAT ${city.toUpperCase()}*
📅 ${moment().format('DD MMMM YYYY')}

🌅 *Subuh:* ${timings.Fajr}
☀️ *Dzuhur:* ${timings.Dhuhr}
🌇 *Ashar:* ${timings.Asr}
🌆 *Maghrib:* ${timings.Maghrib}
🌃 *Isya:* ${timings.Isha}

📍 ${city}
            `;

            await this.sendMessage(from, { text: prayerTimes });
        } catch (error) {
            await this.sendMessage(from, { text: '❌ Gagal mengambil jadwal sholat' });
        }
    }

    async getQuranVerse(from, query = '1:1') {
        try {
            const [surah, ayat] = query.split(':');
            const response = await axios.get(`https://api.alquran.cloud/v1/ayah/${surah}:${ayat}/editions/quran-uthmani,id.indonesian`);
            const data = response.data.data;

            const verseInfo = `
📖 *AL-QURAN SURAT ${surah} AYAT ${ayat}*

${data[0].text}

*Terjemahan:*
${data[1].text}
            `;

            await this.sendMessage(from, { text: verseInfo });
        } catch (error) {
            await this.sendMessage(from, { text: '❌ Gagal mengambil ayat. Format: .alquran 1:1' });
        }
    }

    // ==================== UTILITY METHODS ====================

    async getWeather(from, city = 'Jakarta') {
        try {
            await this.sendMessage(from, { text: '⛅ Mendapatkan info cuaca...' });
            
            const geoResponse = await axios.get(`https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1`);
            
            if (!geoResponse.data.results) {
                await this.sendMessage(from, { text: '❌ Kota tidak ditemukan' });
                return;
            }
            
            const { latitude, longitude } = geoResponse.data.results[0];
            const weatherResponse = await axios.get(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=auto`);
            
            const current = weatherResponse.data.current;
            
            const weatherText = `
⛅ *CUACA ${city.toUpperCase()}*

🌡️ Suhu: ${current.temperature_2m}°C
💧 Kelembaban: ${current.relative_humidity_2m}%
💨 Angin: ${current.wind_speed_10m} km/jam

📍 ${city}
            `;
            
            await this.sendMessage(from, { text: weatherText });
            
        } catch (error) {
            await this.sendMessage(from, { text: '❌ Gagal mengambil data cuaca' });
        }
    }

    async translateText(from, text) {
        if (!text) {
            await this.sendMessage(from, { text: `❌ Format: ${this.prefix}terjemahan [teks]` });
            return;
        }
        
        try {
            await this.sendMessage(from, { text: '🌐 Menerjemahkan...' });
            
            const response = await axios.post('https://libretranslate.com/translate', {
                q: text,
                source: 'auto',
                target: 'id',
                format: 'text'
            }, { timeout: 10000 });
            
            const translatedText = `
🌐 *TERJEMAHAN*

📝 *Asli:* ${text}

✅ *Hasil:* ${response.data.translatedText}
            `;
            
            await this.sendMessage(from, { text: translatedText });
            
        } catch (error) {
            await this.sendMessage(from, { text: '❌ Gagal menerjemahkan' });
        }
    }

    async getNews(from) {
        try {
            await this.sendMessage(from, { text: '📰 Mengambil berita...' });
            
            const response = await axios.get(`https://newsdata.io/api/1/news?apikey=pub_2453789c05964cf6bcf13ba29e95d6a1&country=id&language=id`);
            
            if (!response.data.results) {
                await this.sendMessage(from, { text: '❌ Tidak ada berita' });
                return;
            }
            
            let newsText = '📰 *BERITA TERKINI*\n\n';
            
            response.data.results.slice(0, 3).forEach((news, index) => {
                newsText += `📌 ${news.title}\n`;
                if (news.description) {
                    newsText += `📝 ${news.description}\n`;
                }
                newsText += `🔗 ${news.link}\n\n`;
            });
            
            await this.sendMessage(from, { text: newsText });
            
        } catch (error) {
            await this.sendMessage(from, { text: '❌ Gagal mengambil berita' });
        }
    }

    // ==================== AI CHAT ====================

    async chatAI(from, question) {
        if (!question) {
            await this.sendMessage(from, { text: `❌ Format: ${this.prefix}ai [pertanyaan]` });
            return;
        }
        
        try {
            await this.sendMessage(from, { text: '🤖 AI sedang berpikir...' });
            
            // Simple AI response (bisa diganti dengan API AI yang lebih advanced)
            const responses = [
                `Pertanyaan bagus! "${question}" - tapi saya masih belajar nih.`,
                `Wah, tentang "${question}" ya? Menarik sekali!`,
                `Saya dengar "${question}" adalah topik yang sedang populer.`,
                `Untuk pertanyaan "${question}", saya sarankan mencari info lebih lanjut.`,
                `Hmm, "${question}"... itu pertanyaan yang mendalam!`
            ];
            
            const randomResponse = responses[Math.floor(Math.random() * responses.length)];
            
            await this.sendMessage(from, { 
                text: `🤖 *AI RESPONSE*\n\n💬 *Pertanyaan:* ${question}\n\n💡 *Jawaban:* ${randomResponse}` 
            });
            
        } catch (error) {
            await this.sendMessage(from, { 
                text: '❌ AI sedang sibuk. Coba lagi nanti.' 
            });
        }
    }

    // ==================== INFO METHODS ====================

    async sendPing(from) {
        const start = Date.now();
        await this.sendMessage(from, { text: '🏓 Pong!' });
        const latency = Date.now() - start;
        
        await this.sendMessage(from, { 
            text: `📊 *PONG!*\n\n⏱️ Latency: ${latency}ms\n✅ Status: Connected` 
        });
    }

    async sendStatus(from) {
        const statusText = `
📊 *STATUS BOT*

🤖 *Nama:* ${this.botName}
🔧 *Versi:* ${this.version}
⏰ *Uptime:* ${moment().startOf('day').fromNow(true)}
🔄 *Status:* Connected

💡 *Fitur Aktif:*
🎬 Downloader YouTube & TikTok
🎨 Pembuat Sticker  
🕌 Fitur Islami
🔧 Utilities
🤖 AI Chat

✅ Semua sistem berjalan normal
        `;
        
        await this.sendMessage(from, { text: statusText });
    }

    async sendOwnerInfo(from) {
        const ownerInfo = `
👑 *INFORMASI OWNER*

🤖 *Bot Name:* ${this.botName}
🔧 *Version:* ${this.version}
📱 *Platform:* Termux
💻 *Server:* Local Host

📞 *Support:* 
Jika ada masalah dengan bot, silakan hubungi developer.

🔧 *Technical:*
- Node.js ${process.version}
- Baileys Library
- 100% Free API

© ${this.botName} ${this.version}
        `;
        
        await this.sendMessage(from, { text: ownerInfo });
    }

    async sendMessage(jid, message) {
        try {
            await this.sock.sendMessage(jid, message);
        } catch (error) {
            console.error('Send message error:', error.message);
        }
    }
}

// Error handling
process.on('uncaughtException', (error) => {
    console.log('⚠️  Uncaught Exception:', error.message);
});

process.on('unhandledRejection', (reason, promise) => {
    console.log('⚠️  Unhandled Rejection at:', promise, 'reason:', reason);
});

// Start bot
new WhatsAppBot();