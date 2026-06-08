# Google Photos MCP Server

An MCP server that lets Claude browse your Google Photos library — list albums, view photos, and search by content or date.

## Setup

### 1. Create Google Cloud credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project (or use an existing one)
3. Enable the **Google Photos Library API**
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth 2.0 Client ID**
5. Application type: **Web application**
6. Add `http://localhost:3456/oauth2callback` as an authorized redirect URI
7. Copy your **Client ID** and **Client Secret**

### 2. Install dependencies

```bash
cd google-photos-mcp
npm install
```

### 3. Authorize (one-time)

```bash
export GOOGLE_CLIENT_ID=your_client_id
export GOOGLE_CLIENT_SECRET=your_client_secret
node auth.js
```

This opens a browser window. After you grant access, the token is saved to `~/.google-photos-mcp-token.json`.

### 4. Configure Claude Code

Add to your Claude Code MCP settings (`~/.claude/settings.json` or `.claude/settings.json`):

```json
{
  "mcpServers": {
    "google-photos": {
      "command": "node",
      "args": ["/absolute/path/to/google-photos-mcp/index.js"],
      "env": {
        "GOOGLE_CLIENT_ID": "your_client_id",
        "GOOGLE_CLIENT_SECRET": "your_client_secret"
      }
    }
  }
}
```

## Available Tools

| Tool | Description |
|------|-------------|
| `list_albums` | List all albums in your library |
| `get_album` | Get details of a specific album by ID |
| `get_album_photos` | List photos/videos inside an album |
| `get_media_item` | Get details and direct URL for a photo/video |
| `list_photos` | List recent photos from your library |
| `search_photos` | Search by content category or date range |

### Content categories for `search_photos`

`ANIMALS`, `ARTS_CRAFTS`, `BIRTHDAYS`, `CITYSCAPES`, `COOKING`, `CRAFTS`, `DOCUMENTS`, `FASHION`, `FLOWERS`, `FOOD`, `GARDENS`, `HOLIDAYS`, `HOUSES`, `LANDMARKS`, `LANDSCAPES`, `NIGHT`, `PEOPLE`, `PERFORMANCES`, `PETS`, `RECEIPTS`, `SCREENSHOTS`, `SELFIES`, `SHOPPING`, `SPORT`, `TRAVEL`, `WEDDINGS`, `WHITEBOARDS`
