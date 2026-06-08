#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { createPhotosClient } from './photos-client.js';

const server = new Server(
  { name: 'google-photos', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

let photos;
try {
  photos = createPhotosClient();
} catch (err) {
  // Surface the error when a tool is called, not at startup
  photos = null;
  process.stderr.write(`Google Photos client init failed: ${err.message}\n`);
}

function clientOrThrow() {
  if (!photos) throw new Error('Google Photos not configured. Set GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and run: node auth.js');
  return photos;
}

const TOOLS = [
  {
    name: 'list_albums',
    description: 'List Google Photos albums for the authenticated user.',
    inputSchema: {
      type: 'object',
      properties: {
        page_size: { type: 'number', description: 'Max albums to return (default 20, max 50)' },
        page_token: { type: 'string', description: 'Token for next page of results' },
      },
    },
  },
  {
    name: 'get_album',
    description: 'Get details of a specific album by its ID.',
    inputSchema: {
      type: 'object',
      required: ['album_id'],
      properties: {
        album_id: { type: 'string', description: 'The album ID' },
      },
    },
  },
  {
    name: 'get_album_photos',
    description: 'List photos/videos in a specific album.',
    inputSchema: {
      type: 'object',
      required: ['album_id'],
      properties: {
        album_id: { type: 'string', description: 'The album ID' },
        page_size: { type: 'number', description: 'Max items to return (default 25, max 100)' },
        page_token: { type: 'string', description: 'Token for next page of results' },
      },
    },
  },
  {
    name: 'get_media_item',
    description: 'Get details and a direct URL for a specific photo or video by its ID.',
    inputSchema: {
      type: 'object',
      required: ['media_item_id'],
      properties: {
        media_item_id: { type: 'string', description: 'The media item ID' },
      },
    },
  },
  {
    name: 'list_photos',
    description: 'List recent photos and videos from the library.',
    inputSchema: {
      type: 'object',
      properties: {
        page_size: { type: 'number', description: 'Max items to return (default 25, max 100)' },
        page_token: { type: 'string', description: 'Token for next page of results' },
      },
    },
  },
  {
    name: 'search_photos',
    description: 'Search photos by content categories or date range.',
    inputSchema: {
      type: 'object',
      properties: {
        page_size: { type: 'number', description: 'Max items to return (default 25, max 100)' },
        page_token: { type: 'string', description: 'Token for next page of results' },
        content_categories: {
          type: 'array',
          items: { type: 'string' },
          description: 'Filter by content categories, e.g. ["ANIMALS", "LANDSCAPES", "PEOPLE", "FOOD", "TRAVEL", "BIRTHDAYS", "PETS"]',
        },
        date_ranges: {
          type: 'array',
          description: 'Date ranges to filter by. Each item has startDate and endDate with year/month/day fields.',
          items: {
            type: 'object',
            properties: {
              startDate: { type: 'object', properties: { year: { type: 'number' }, month: { type: 'number' }, day: { type: 'number' } } },
              endDate: { type: 'object', properties: { year: { type: 'number' }, month: { type: 'number' }, day: { type: 'number' } } },
            },
          },
        },
      },
    },
  },
];

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args = {} } = request.params;

  try {
    const client = clientOrThrow();
    let result;

    switch (name) {
      case 'list_albums': {
        result = await client.listAlbums(args.page_size, args.page_token);
        break;
      }
      case 'get_album': {
        result = await client.getAlbum(args.album_id);
        break;
      }
      case 'get_album_photos': {
        result = await client.getAlbumPhotos(args.album_id, args.page_size, args.page_token);
        break;
      }
      case 'get_media_item': {
        result = await client.getMediaItem(args.media_item_id);
        break;
      }
      case 'list_photos': {
        result = await client.listMediaItems(args.page_size, args.page_token);
        break;
      }
      case 'search_photos': {
        const contentFilter = args.content_categories?.length
          ? { includedContentCategories: args.content_categories }
          : undefined;
        const dateFilter = args.date_ranges?.length
          ? { ranges: args.date_ranges }
          : undefined;
        result = await client.searchPhotos({
          pageSize: args.page_size,
          pageToken: args.page_token,
          contentFilter,
          dateFilter,
        });
        break;
      }
      default:
        throw new Error(`Unknown tool: ${name}`);
    }

    return {
      content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
    };
  } catch (err) {
    return {
      content: [{ type: 'text', text: `Error: ${err.message}` }],
      isError: true,
    };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);
