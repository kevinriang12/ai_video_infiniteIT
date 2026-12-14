const fs = require('fs');
const path = require('path');
const http = require('http');
const { exec } = require('child_process');
const { google } = require('googleapis');

const CREDENTIALS_PATH = path.join(__dirname, 'credentials.json');
const TOKEN_PATH = path.join(__dirname, 'token.json');
const SCOPES = ['https://www.googleapis.com/auth/drive.file'];

async function authorizeOnce() {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    console.error('❌ File credentials.json tidak ditemukan di folder video_ai!');
    process.exit(1);
  }

  const raw = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
  const keys = raw.installed || raw.web;
  const redirectUri = 'http://localhost:4289/oauth2callback';

  const oauth2Client = new google.auth.OAuth2(
    keys.client_id,
    keys.client_secret,
    redirectUri
  );

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: SCOPES,
  });

  const server = http.createServer(async (req, res) => {
    if (!req.url.startsWith('/oauth2callback')) return;
    const urlObj = new URL(req.url, redirectUri);
    const code = urlObj.searchParams.get('code');

    if (code) {
      try {
        const { tokens } = await oauth2Client.getToken(code);
        fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<h2>✅ Login Google Drive Berhasil! Silakan tutup tab ini dan kembali ke terminal.</h2>');
        console.log('✅ token.json berhasil disimpan! Siap menjalankan auto-pilot.');
        server.close();
        process.exit(0);
      } catch (err) {
        res.writeHead(500);
        res.end('Gagal mengambil token: ' + err.message);
        console.error(err);
      }
    }
  });

  server.listen(4289, () => {
    console.log('🌐 Membuka browser untuk login Google Drive (1 kali saja)...');
    console.log('Jika browser tidak terbuka otomatis, buka link ini:\n', authUrl);
    const startCmd =
      process.platform === 'win32'
        ? `start "" "${authUrl}"`
        : process.platform === 'darwin'
          ? `open "${authUrl}"`
          : `xdg-open "${authUrl}"`;
    exec(startCmd);
  });
}

authorizeOnce();
