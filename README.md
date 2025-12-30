# Support Agentic AI - Prototype

A Next.js prototype for fetching and displaying open Zendesk tickets.

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env.local` file in the root directory with your Zendesk credentials:

```env
ZENDESK_SUBDOMAIN=your-subdomain
ZENDESK_EMAIL=your-email@company.com
ZENDESK_API_TOKEN=your-api-token
```

**How to get your Zendesk API token:**
1. Log into your Zendesk account
2. Go to Admin → API → Zendesk API
3. Enable Token Access
4. Generate a new API token
5. Copy the token and add it to `.env.local`

**Note:** The subdomain is the part before `.zendesk.com` in your Zendesk URL.
For example, if your Zendesk URL is `https://company.zendesk.com`, your subdomain is `company`.

### 3. Run Development Server

```bash
npm run dev
```

### 4. Open the Application

Visit [http://localhost:3000/zendesk](http://localhost:3000/zendesk) to view open tickets.

## Project Structure

```
├── app/
│   ├── api/
│   │   └── zendesk/
│   │       └── open-tickets/
│   │           └── route.ts          # API route for fetching tickets
│   ├── zendesk/
│   │   └── page.tsx                  # UI page displaying tickets
│   ├── layout.tsx                    # Root layout
│   └── page.tsx                      # Home page
├── lib/
│   └── zendesk.ts                    # Helper functions for Zendesk API
├── types/
│   └── zendesk.ts                    # TypeScript type definitions
└── README.md
```

## Features

- **Server-side API route** (`/api/zendesk/open-tickets`) that securely handles Zendesk authentication
- **Client-side UI page** (`/zendesk`) that displays open tickets in a table
- **Type-safe** with TypeScript types for Zendesk API responses
- **Modular helpers** in `lib/zendesk.ts` for easy extension to other integrations (Jira, Confluence, etc.)

## API Endpoint

### GET `/api/zendesk/open-tickets`

Fetches all open tickets from Zendesk using the Search API.

**Query:** `type:ticket status<solved`

**Response:**
```json
[
  {
    "id": 123,
    "subject": "Ticket subject",
    "status": "open",
    "priority": "high",
    "created_at": "2024-01-01T00:00:00Z",
    "updated_at": "2024-01-01T00:00:00Z",
    "requester_id": 456,
    "assignee_id": 789,
    "url": "https://subdomain.zendesk.com/agent/tickets/123"
  }
]
```

## Next Steps

This is a minimal prototype. Future enhancements could include:
- Database storage for tickets
- Caching layer
- AI-powered ticket analysis
- Jira and Confluence integrations
- Ticket filtering and search
- Real-time updates


