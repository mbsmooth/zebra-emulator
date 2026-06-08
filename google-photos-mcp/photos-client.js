import { OAuth2Client } from 'google-auth-library';
import { readFileSync, writeFileSync, existsSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

const TOKEN_PATH = join(homedir(), '.google-photos-mcp-token.json');
const BASE_URL = 'https://photoslibrary.googleapis.com/v1';

export function createPhotosClient() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error('GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must be set');
  }
  if (!existsSync(TOKEN_PATH)) {
    throw new Error(`No token found at ${TOKEN_PATH}. Run: node auth.js`);
  }

  const token = JSON.parse(readFileSync(TOKEN_PATH, 'utf8'));
  const oauth2 = new OAuth2Client(clientId, clientSecret);
  oauth2.setCredentials(token);

  async function getAccessToken() {
    const { credentials } = await oauth2.refreshAccessToken();
    writeFileSync(TOKEN_PATH, JSON.stringify(credentials));
    return credentials.access_token;
  }

  async function request(path, options = {}) {
    const accessToken = await getAccessToken();
    const url = path.startsWith('http') ? path : `${BASE_URL}${path}`;
    const res = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Google Photos API error ${res.status}: ${body}`);
    }
    return res.json();
  }

  return {
    async listAlbums(pageSize = 20, pageToken) {
      const params = new URLSearchParams({ pageSize });
      if (pageToken) params.set('pageToken', pageToken);
      return request(`/albums?${params}`);
    },

    async getAlbum(albumId) {
      return request(`/albums/${albumId}`);
    },

    async getAlbumPhotos(albumId, pageSize = 25, pageToken) {
      const body = { albumId, pageSize };
      if (pageToken) body.pageToken = pageToken;
      return request('/mediaItems:search', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },

    async getMediaItem(mediaItemId) {
      return request(`/mediaItems/${mediaItemId}`);
    },

    async searchPhotos({ query, pageSize = 25, pageToken, dateFilter, contentFilter } = {}) {
      const body = { pageSize };
      if (pageToken) body.pageToken = pageToken;
      if (dateFilter || contentFilter) {
        body.filters = {};
        if (dateFilter) body.filters.dateFilter = dateFilter;
        if (contentFilter) body.filters.contentFilter = contentFilter;
      }
      return request('/mediaItems:search', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },

    async listMediaItems(pageSize = 25, pageToken) {
      const params = new URLSearchParams({ pageSize });
      if (pageToken) params.set('pageToken', pageToken);
      return request(`/mediaItems?${params}`);
    },
  };
}
