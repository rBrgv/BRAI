import fs from 'fs';
import path from 'path';

const METADATA_PATH = path.join(process.cwd(), 'app', 'KB', 'kb-metadata.json');
const HELP_CENTER_OUTPUT_PATH = path.join(process.cwd(), 'app', 'KB', 'extracted-text', 'Help Center');
const HELP_CENTER_BASE_URL = 'https://support.sai360.com';

interface DocumentMetadata {
  id: string;
  filePath: string;
  fileName: string;
  category: 'compliance' | 'platform' | 'solution' | 'system' | 'help-center';
  subcategory?: string;
  title: string;
  textPath: string;
  metadata: {
    year?: number;
    version?: string;
    product?: string;
    pages?: number;
    extractedAt: string;
    url?: string;
    articleId?: number;
  };
}

interface ZendeskArticle {
  id: number;
  url: string;
  html_url: string;
  title: string;
  body: string;
  section_id: number;
  created_at: string;
  updated_at: string;
  author_id: number;
  draft: boolean;
  promoted: boolean;
  position: number;
  vote_sum: number;
  vote_count: number;
  locale: string;
  source_locale: string;
  outdated: boolean;
  outdated_locales: string[];
  edited_at: string;
  user_segment_id: number | null;
  permission_group_id: number;
  content_tag_ids: number[];
  label_names: string[];
}

interface ZendeskHelpCenterResponse {
  articles: ZendeskArticle[];
  next_page: string | null;
  previous_page: string | null;
  count: number;
}

/**
 * Strips HTML tags and converts to plain text
 */
function stripHTML(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fetches articles from Zendesk Help Center API
 */
async function fetchHelpCenterArticles(): Promise<ZendeskArticle[]> {
  const articles: ZendeskArticle[] = [];
  let page = 1;
  const perPage = 100;
  let hasMore = true;

  console.log('Fetching articles from Zendesk Help Center...\n');

  while (hasMore) {
    try {
      const url = `${HELP_CENTER_BASE_URL}/api/v2/help_center/articles.json?per_page=${perPage}&page=${page}&sort_by=updated_at&sort_order=desc`;
      
      console.log(`Fetching page ${page}...`);
      const response = await fetch(url, {
        headers: {
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
          console.warn('⚠ Help Center API requires authentication. Trying public access...');
          // Try without auth - some Help Centers allow public access
          const publicResponse = await fetch(url);
          if (!publicResponse.ok) {
            console.error(`❌ Failed to fetch articles: ${publicResponse.status} ${publicResponse.statusText}`);
            console.log('\n💡 Note: Help Center articles may require authentication.');
            console.log('   You can manually add articles or configure Zendesk API access.');
            break;
          }
          const data: ZendeskHelpCenterResponse = await publicResponse.json();
          articles.push(...data.articles);
          hasMore = !!data.next_page;
          page++;
          if (!hasMore || data.articles.length === 0) break;
          continue;
        }
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data: ZendeskHelpCenterResponse = await response.json();
      articles.push(...data.articles);
      
      console.log(`  ✓ Fetched ${data.articles.length} articles (total: ${articles.length})`);
      
      hasMore = !!data.next_page && data.articles.length > 0;
      page++;
      
      // Safety limit
      if (page > 50) {
        console.warn('⚠ Reached page limit (50). Stopping.');
        break;
      }
    } catch (error) {
      console.error(`Error fetching page ${page}:`, error);
      hasMore = false;
    }
  }

  return articles;
}

/**
 * Categorizes article based on title and content
 */
function categorizeArticle(article: ZendeskArticle): {
  category: 'compliance' | 'platform' | 'solution' | 'system' | 'help-center';
  subcategory?: string;
} {
  const titleLower = article.title.toLowerCase();
  const bodyLower = article.body.toLowerCase();
  const combined = titleLower + ' ' + bodyLower;

  if (combined.includes('compliance') || combined.includes('regulatory')) {
    return { category: 'compliance', subcategory: 'help-center' };
  }
  if (combined.includes('platform') || combined.includes('grc')) {
    return { category: 'platform', subcategory: 'help-center' };
  }
  if (combined.includes('solution') || combined.includes('administration')) {
    return { category: 'solution', subcategory: 'help-center' };
  }
  if (combined.includes('system') || combined.includes('requirements')) {
    return { category: 'system', subcategory: 'help-center' };
  }

  return { category: 'help-center', subcategory: 'general' };
}

/**
 * Processes and saves Help Center articles
 */
async function processHelpCenterArticles(articles: ZendeskArticle[]): Promise<DocumentMetadata[]> {
  const metadata: DocumentMetadata[] = [];
  
  fs.mkdirSync(HELP_CENTER_OUTPUT_PATH, { recursive: true });

  console.log(`\nProcessing ${articles.length} articles...\n`);

  for (let i = 0; i < articles.length; i++) {
    const article = articles[i];
    
    try {
      // Skip draft articles
      if (article.draft) {
        continue;
      }

      // Convert HTML to text
      const textContent = stripHTML(article.body);
      
      if (textContent.trim().length < 100) {
        console.warn(`⚠ Skipping article ${article.id}: insufficient content`);
        continue;
      }

      // Categorize
      const category = categorizeArticle(article);

      // Create safe filename
      const safeTitle = article.title
        .replace(/[^a-zA-Z0-9\s]/g, '')
        .replace(/\s+/g, '_')
        .substring(0, 100);
      
      const fileName = `article_${article.id}_${safeTitle}.txt`;
      const textPath = path.join(HELP_CENTER_OUTPUT_PATH, fileName);

      // Save text file
      fs.writeFileSync(textPath, textContent, 'utf-8');

      // Create metadata
      const docMeta: DocumentMetadata = {
        id: `help_center_article_${article.id}`,
        filePath: article.html_url,
        fileName: fileName,
        category: category.category,
        subcategory: category.subcategory,
        title: article.title,
        textPath: textPath,
        metadata: {
          extractedAt: new Date().toISOString(),
          url: article.html_url,
          articleId: article.id,
        },
      };

      metadata.push(docMeta);
      
      if ((i + 1) % 10 === 0) {
        process.stdout.write(`[${i + 1}/${articles.length}] Processed...\r`);
      }
    } catch (error) {
      console.error(`✗ Failed to process article ${article.id}:`, error);
    }
  }

  console.log(`\n✅ Processed ${metadata.length} articles`);
  return metadata;
}

async function main() {
  try {
    // Fetch articles
    const articles = await fetchHelpCenterArticles();

    if (articles.length === 0) {
      console.log('\n⚠ No articles fetched. Help Center may require authentication.');
      console.log('   You can manually add articles or configure Zendesk API credentials.');
      process.exit(0);
    }

    // Process articles
    const newMetadata = await processHelpCenterArticles(articles);

    // Load existing metadata
    let existingMetadata: DocumentMetadata[] = [];
    if (fs.existsSync(METADATA_PATH)) {
      existingMetadata = JSON.parse(fs.readFileSync(METADATA_PATH, 'utf-8'));
    }

    // Filter out any existing Help Center articles to avoid duplicates
    const existingHelpCenterIds = new Set(
      existingMetadata
        .filter(doc => doc.category === 'help-center')
        .map(doc => doc.id)
    );

    const uniqueNewMetadata = newMetadata.filter(
      doc => !existingHelpCenterIds.has(doc.id)
    );

    // Merge metadata
    const mergedMetadata = [...existingMetadata, ...uniqueNewMetadata];

    // Save updated metadata
    fs.writeFileSync(METADATA_PATH, JSON.stringify(mergedMetadata, null, 2), 'utf-8');

    console.log(`\n✅ Help Center integration complete!`);
    console.log(`   - ${uniqueNewMetadata.length} new articles added`);
    console.log(`   - ${mergedMetadata.length} total documents in KB`);
    console.log(`   - Metadata: ${METADATA_PATH}`);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

main();

