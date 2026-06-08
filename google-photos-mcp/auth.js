#!/usr/bin/env node
/**
 * Run this script once to authorize Google Photos access.
 * It opens a browser, asks you to grant access, then saves a token
 * to ~/.google-photos-mcp-token.json for the MCP server to reuse.
 */

import { OAuth2Client } from 'google-auth-library';
import { createServer } from 'http';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';
import open from 'open';

const TOKEN_PATH = join(homedir(), '.google-photos-mcp-token.json');
const PORT = 3456;
const REDIRECT_URI = `http://localhost:${PORT}/oauth2callback`;

const SCOPES = [
  'https://www.googleapis.com/auth/photoslibrary.readonly',
];

function getCredentials() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    console.error('Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables.');
    process.exit(1);
  }
  return { clientId, clientSecret };
}

async function authorize() {
  const { clientId, clientSecret } = getCredentials();
  const client = new OAuth2Client(clientId, clientSecret, REDIRECT_URI);

  if (existsSync(TOKEN_PATH)) {
    const token = JSON.parse(readFileSync(TOKEN_PATH, 'utf8'));
    client.setCredentials(token);
    try {
      const { credentials } = await client.refreshAccessToken();
      writeFileSync(TOKEN_PATH, JSON.stringify(credentials));
      console.log('Token refreshed and saved to', TOKEN_PATH);
      return;
    } catch {
      console.log('Stored token invalid, re-authorizing...');
    }
  }

  const authUrl = client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent',
  });

  console.log('Opening browser for Google authorization...');
  console.log('If it does not open automatically, visit:\n', authUrl);
  await open(authUrl);

  await new Promise((resolve, reject) => {
    const server = createServer(async (req, res) => {
      const url = new URL(req.url, `http://localhost:${PORT}`);
      if (url.pathname !== '/oauth2callback') {
        res.end('Not found');
        return;
      }
      const code = url.searchParams.get('code');
      if (!code) {
        res.end('Missing code');
        reject(new Error('Missing authorization code'));
        return;
      }
      try {
        const { tokens } = await client.getToken(code);
        writeFileSync(TOKEN_PATH, JSON.stringify(tokens));
        res.end('<h2>Authorization successful! You can close this tab.</h2>');
        console.log('Token saved to', TOKEN_PATH);
        server.close();
        resolve();
      } catch (err) {
        res.end('Authorization failed: ' + err.message);
        reject(err);
      }
    });
    server.listen(PORT, () => console.log(`Waiting for OAuth callback on port ${PORT}...`));
    server.on('error', reject);
  });
}

authorize().catch(err => { console.error(err.message); process.exit(1); });
