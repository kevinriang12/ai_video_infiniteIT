const fs = require('fs');
const path = require('path');
const http = require('http');
const { google } = require('googleapis');

const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');
const YT_TOKEN_PATH = path.join(__dirname, 'youtube-token.json');
const PORT = 4289;
const REDIRECT_URI = `http://localhost:${PORT}/oauth2callback`;

const SCOPES = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube.force-ssl',
];

async function main() {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    console.error('❌ File credentials.json tidak ditemukan di folder ini!');
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
  const keys = raw.installed || raw.web;
  const oauth2Client = new google.auth.OAuth2(keys.client_id, keys.client_secret, REDIRECT_URI);

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES,
  });

  console.log('\n======================================================');
  console.log('🔐 LOGIN AKUN YOUTUBE CHANNEL (INFINITE IT)');
  console.log('======================================================');
  console.log('1. Buka link berikut di browser kamu:\n');
  console.log(authUrl);
  console.log('\n2. Pilih akun Google / Brand Account channel INFINITE IT.');
  console.log('3. Klik Lanjutkan / Izinkan (Allow).\n');

  const server = http.createServer(async (req, res) => {
    try {
      if (!req.url || !req.url.startsWith('/oauth2callback')) return;
      const urlObj = new URL(req.url, `http://localhost:${PORT}`);
      const code = urlObj.searchParams.get('code');
      if (!code) {
        res.end('Kode otorisasi tidak ditemukan.');
        return;
      }

      const { tokens } = await oauth2Client.getToken(code);
      fs.writeFileSync(YT_TOKEN_PATH, JSON.stringify(tokens, null, 2));

      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h2>✅ Login YouTube Berhasil! Silakan tutup tab ini dan kembali ke terminal.</h2>');

      console.log('✅ youtube-token.json berhasil dibuat! Auto-upload YouTube siap dipakai.');
      server.close();
      process.exit(0);
    } catch (err) {
      console.error('❌ Gagal menukar token:', err.message);
      res.end('Gagal login: ' + err.message);
      server.close();
      process.exit(1);
    }
  });

  server.listen(PORT, () => {
    console.log(`⏳ Menunggu konfirmasi login di http://localhost:${PORT} ...`);
  });
}

main();
