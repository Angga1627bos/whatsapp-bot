#!/bin/bash
echo "📦 Installing WhatsApp Bot for Termux..."
echo "🔄 Updating packages..."
pkg update -y && pkg upgrade -y

echo "📥 Installing dependencies..."
pkg install nodejs git ffmpeg -y

echo "🔧 Setting up project..."
mkdir ~/whatsapp-bot
cd ~/whatsapp-bot

echo "📄 Creating package.json..."
cat > package.json << EOF
{
  "name": "whatsapp-bot-termux",
  "version": "1.0.0",
  "description": "WhatsApp Bot for Termux",
  "main": "index.js",
  "scripts": {
    "start": "node index.js"
  },
  "dependencies": {
    "@adiwajshing/baileys": "^6.5.0",
    "axios": "^1.6.0",
    "moment-timezone": "^0.5.43",
    "node-cron": "^3.0.3",
    "qrcode-terminal": "^0.12.0",
    "ytdl-core": "^4.11.5"
  }
}
EOF

echo "📥 Installing npm packages..."
npm install

echo "✅ Installation complete!"
echo "🚀 Run: cd ~/whatsapp-bot && node index.js"