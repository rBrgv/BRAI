import fs from 'fs';
import path from 'path';

const METADATA_PATH = path.join(process.cwd(), 'app', 'KB', 'kb-metadata.json');

export interface KBTextDocument {
  id: string;
  filePath: string;
  fileName: string;
  category: 'compliance' | 'platform' | 'solution' | 'system' | 'help-center';
  subcategory?: string;
  title: string;
  content: string;
  metadata: {
    year?: number;
    version?: string;
    product?: string;
    pages?: number;
    extractedAt: string;
  };
}

let cachedDocuments: KBTextDocument[] | null = null;

/**
 * Loads all KB documents from extracted text files
 * Caches in memory for performance
 */
export function loadKBTextFiles(forceReload: boolean = false): KBTextDocument[] {
  if (cachedDocuments && !forceReload) {
    return cachedDocuments;
  }
  
  try {
    if (!fs.existsSync(METADATA_PATH)) {
      console.warn('KB metadata not found. Run "npm run extract-kb" first.');
      return [];
    }
    
    const metadata = JSON.parse(fs.readFileSync(METADATA_PATH, 'utf-8'));
    const documents: KBTextDocument[] = [];
    
    for (const meta of metadata) {
      try {
        if (fs.existsSync(meta.textPath)) {
          const content = fs.readFileSync(meta.textPath, 'utf-8');
          documents.push({
            id: meta.id,
            filePath: meta.filePath,
            fileName: meta.fileName,
            category: meta.category,
            subcategory: meta.subcategory,
            title: meta.title,
            content,
            metadata: meta.metadata,
          });
        } else {
          console.warn(`Text file not found: ${meta.textPath}`);
        }
      } catch (error) {
        console.warn(`Failed to load ${meta.textPath}:`, error);
      }
    }
    
    cachedDocuments = documents;
    return documents;
  } catch (error) {
    console.error('Error loading KB text files:', error);
    return [];
  }
}

/**
 * Gets document count by category
 */
export function getKBCategoryStats(): Record<string, number> {
  const docs = loadKBTextFiles();
  const stats: Record<string, number> = {};
  
  docs.forEach(doc => {
    stats[doc.category] = (stats[doc.category] || 0) + 1;
  });
  
  return stats;
}

