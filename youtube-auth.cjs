// Jalankan sekali: node youtube-auth.cjs
// Menghasilkan youtube-token.json untuk upload otomatis ke YouTube.
// Syarat: YouTube Data API v3 sudah diaktifkan di Google Cloud project yang sama dengan credentials.json,
// dan redirect URI http://localhost:4289/oauth2callback sudah terdaftar (sama seperti drive-auth.cjs).
const fs = require('fs');
const path = require('path');
const http = require('http');
const { google } = require('googleapis');

const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');
const TOKEN_PATH = path.join(__dirname, 'youtube-token.json');
const REDIRECT = 'http://localhost:4289/oauth2callback';

if (!fs.existsSync(CREDENTIALS_PATH)) {
  console.error('credentials.json tidak ditemukan.');
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
const keys = raw.installed || raw.web;
const client = new google.auth.OAuth2(keys.client_id, keys.client_secret, REDIRECT);

const authUrl = client.generateAuthUrl({
  access_type: 'offline',
  prompt: 'consent',
  scope: ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.force-ssl'],
});

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, REDIRECT);
    if (url.pathname !== '/oauth2callback') {
      res.writeHead(404).end();
      return;
    }
    const code = url.searchParams.get('code');
    if (!code) {
      res.writeHead(400).end('Kode otorisasi tidak ada.');
      return;
    }
    const { tokens } = await client.getToken(code);
    fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Berhasil! youtube-token.json sudah dibuat. Tab ini boleh ditutup.');
    console.log('✅ Tersimpan: youtube-token.json');
    server.close(() => process.exit(0));
  } catch (err) {
    res.writeHead(500).end('Gagal: ' + err.message);
    console.error('❌', err.message);
  }
});

server.listen(4289, () => {
  console.log('Buka link ini di browser dan izinkan akses:\n');
  console.log(authUrl + '\n');
});
