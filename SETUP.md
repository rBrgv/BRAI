# SAI360 Support Intelligence Platform - Setup Guide

## Quick Start

### 1. Clone the Repository

```bash
git clone git@github.com:rBrgv/BRAI.git
cd BRAI
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create `.env.local` file in the root directory:

```env
ZENDESK_SUBDOMAIN=sai360
ZENDESK_EMAIL=your-email@company.com
ZENDESK_API_TOKEN=your-api-token-here
```

**How to get Zendesk API token:**
1. Log into https://sai360.zendesk.com
2. Go to Admin → API → Zendesk API
3. Enable Token Access
4. Generate a new API token
5. Copy the token and add it to `.env.local`

**Note:** The subdomain is the part before `.zendesk.com` in your Zendesk URL.
For example, if your Zendesk URL is `https://sai360.zendesk.com`, your subdomain is `sai360`.

### 4. Set Up Knowledge Base

**Option A: If you have the KB PDFs**

Place PDFs in: `app/KB/OneDrive_1_29-12-2025/`

Then run:
```bash
npm run extract-kb
npm run fetch-help-center
```

This will:
- Extract text from all PDFs
- Create searchable index
- Fetch Help Center articles

**Option B: If you don't have PDFs**

The app will work without KB, but KB search features won't be available.
You can add KB files later and run `npm run extract-kb`.

### 5. Run the Application

```bash
# Development mode
npm run dev

# Production mode
npm run build
npm start
```

### 6. Access the Application

- **Main Support Dashboard**: http://localhost:3000/zendesk
- **Analytics Dashboard**: http://localhost:3000/analytics
- **Intelligence Reports**: http://localhost:3000/intelligence

## System Requirements

- **Node.js**: 18 or higher
- **npm**: Comes with Node.js
- **Disk Space**: 2GB+ free (if extracting KB PDFs)
- **Internet**: Required for Zendesk API access

## Features

### Support Dashboard (`/zendesk`)
- Google-style unified search (tickets + KB)
- Ticket management with filters
- Automatic KB article suggestions
- Manual KB search
- Real-time ticket details

### Analytics Dashboard (`/analytics`)
- Ticket analytics and trends
- Performance metrics
- Comparative analysis
- Data visualization
- CSV export

### Intelligence Reports (`/intelligence`)
- Issue pattern discovery
- Resolution insights
- Knowledge gap analysis
- AI copilot recommendations
- ROI metrics

## Available Scripts

```bash
# Development
npm run dev          # Start development server

# Production
npm run build        # Build for production
npm start            # Start production server

# KB Management
npm run extract-kb   # Extract text from PDFs in app/KB/
npm run fetch-help-center  # Fetch articles from Zendesk Help Center

# Code Quality
npm run lint         # Run ESLint
```

## Project Structure

```
BRAI/
├── app/
│   ├── api/              # API routes
│   │   ├── zendesk/      # Zendesk API endpoints
│   │   └── kb/           # Knowledge base API
│   ├── zendesk/          # Support dashboard
│   ├── analytics/         # Analytics dashboard
│   ├── intelligence/     # Intelligence reports
│   └── KB/               # Knowledge base files
├── lib/                   # Library functions
│   ├── zendesk.ts        # Zendesk API helpers
│   ├── kb-text-loader.ts # KB document loader
│   ├── kb-keyword-search.ts # KB search
│   ├── ticket-analytics.ts  # Analytics
│   ├── ticket-intelligence.ts # Intelligence
│   └── ticket-classifier.ts  # Ticket classification
├── scripts/               # Utility scripts
│   ├── extract-kb-to-text.ts
│   └── fetch-help-center-articles.ts
├── types/                 # TypeScript types
└── package.json           # Dependencies
```

## Troubleshooting

### Port 3000 Already in Use

```bash
PORT=3001 npm run dev
```

### KB Extraction Fails

- Make sure PDFs are in `app/KB/OneDrive_1_29-12-2025/`
- Check file permissions
- Ensure `pdf-parse` package is installed: `npm install pdf-parse`

### Zendesk API Errors

- Verify `.env.local` has correct credentials
- Check API token is active in Zendesk Admin
- Verify subdomain is correct
- Check network connectivity

### Module Not Found Errors

```bash
# Clear cache and reinstall
rm -rf node_modules package-lock.json
npm cache clean --force
npm install
```

### KB Search Returns No Results

- Run `npm run extract-kb` to index PDFs
- Check `app/KB/kb-metadata.json` exists
- Verify text files in `app/KB/extracted-text/`

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `ZENDESK_SUBDOMAIN` | Zendesk subdomain (e.g., "sai360") | Yes |
| `ZENDESK_EMAIL` | Zendesk account email | Yes |
| `ZENDESK_API_TOKEN` | Zendesk API token | Yes |
| `OPENAI_API_KEY` | OpenAI API key (for future embeddings) | No |

## Security Notes

- Never commit `.env.local` to Git
- Keep API tokens secure
- Use private repositories for production code
- Rotate API tokens regularly

## Support

For issues or questions:
1. Check this README
2. Review error messages in browser console
3. Check server logs in terminal
4. Verify environment variables are set correctly

## License

Internal tool for SAI360 Support team.

