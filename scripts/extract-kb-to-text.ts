import fs from 'fs';
import path from 'path';
import pdfParse from 'pdf-parse';

const KB_BASE_PATH = path.join(process.cwd(), 'app', 'KB', 'OneDrive_1_29-12-2025');
const TEXT_OUTPUT_PATH = path.join(process.cwd(), 'app', 'KB', 'extracted-text');
const METADATA_PATH = path.join(process.cwd(), 'app', 'KB', 'kb-metadata.json');

interface DocumentMetadata {
  id: string;
  filePath: string;
  fileName: string;
  category: 'compliance' | 'platform' | 'solution' | 'system';
  subcategory?: string;
  title: string;
  textPath: string;
  metadata: {
    year?: number;
    version?: string;
    product?: string;
    pages?: number;
    extractedAt: string;
  };
}

function findPDFFiles(dir: string): string[] {
  const files: string[] = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        files.push(...findPDFFiles(fullPath));
      } else if (entry.isFile() && entry.name.endsWith('.pdf')) {
        files.push(fullPath);
      }
    }
  } catch (error) {
    console.error(`Error reading directory ${dir}:`, error);
  }
  return files;
}

function categorizeDocument(filePath: string): {
  category: 'compliance' | 'platform' | 'solution' | 'system';
  subcategory?: string;
  metadata: Record<string, any>;
} {
  const normalized = filePath.toLowerCase();
  
  if (normalized.includes('compliance release notes')) {
    const yearMatch = filePath.match(/(\d{4})/);
    return {
      category: 'compliance',
      subcategory: 'release-notes',
      metadata: { year: yearMatch ? parseInt(yearMatch[1]) : undefined },
    };
  }
  
  if (normalized.includes('grc - platform release notes')) {
    const versionMatch = filePath.match(/5\.8\.(\d+)/);
    return {
      category: 'platform',
      subcategory: 'release-notes',
      metadata: { version: versionMatch ? `5.8.${versionMatch[1]}` : undefined },
    };
  }
  
  if (normalized.includes('grc - solution documentation')) {
    const fileName = path.basename(filePath, '.pdf');
    return {
      category: 'solution',
      subcategory: fileName.toLowerCase().replace(/\s+/g, '-'),
      metadata: {},
    };
  }
  
  if (normalized.includes('system_requirements')) {
    return {
      category: 'system',
      subcategory: 'requirements',
      metadata: {},
    };
  }
  
  return { category: 'platform', subcategory: 'other', metadata: {} };
}

async function extractPDFToText(pdfPath: string): Promise<DocumentMetadata | null> {
  try {
    const dataBuffer = fs.readFileSync(pdfPath);
    const data = await pdfParse(dataBuffer);
    
    if (!data.text || data.text.trim().length < 100) {
      console.warn(`⚠ Skipping ${pdfPath}: insufficient text`);
      return null;
    }
    
    // Create relative path structure
    const relativePath = path.relative(KB_BASE_PATH, pdfPath);
    const outputPath = path.join(TEXT_OUTPUT_PATH, relativePath.replace('.pdf', '.txt'));
    const outputDir = path.dirname(outputPath);
    
    fs.mkdirSync(outputDir, { recursive: true });
    fs.writeFileSync(outputPath, data.text, 'utf-8');
    
    const category = categorizeDocument(pdfPath);
    const docId = relativePath.replace(/[^a-zA-Z0-9]/g, '_');
    
    return {
      id: docId,
      filePath: pdfPath,
      fileName: path.basename(pdfPath),
      category: category.category,
      subcategory: category.subcategory,
      title: data.info?.Title || path.basename(pdfPath, '.pdf'),
      textPath: outputPath,
      metadata: {
        ...category.metadata,
        pages: data.numpages,
        extractedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    console.error(`✗ Failed: ${pdfPath}`, error);
    return null;
  }
}

async function main() {
  console.log('📚 Starting PDF text extraction...\n');
  console.log(`Source: ${KB_BASE_PATH}`);
  console.log(`Output: ${TEXT_OUTPUT_PATH}\n`);
  
  if (!fs.existsSync(KB_BASE_PATH)) {
    console.error(`❌ KB directory not found: ${KB_BASE_PATH}`);
    process.exit(1);
  }
  
  fs.mkdirSync(TEXT_OUTPUT_PATH, { recursive: true });
  
  const pdfFiles = findPDFFiles(KB_BASE_PATH);
  console.log(`Found ${pdfFiles.length} PDF files\n`);
  
  if (pdfFiles.length === 0) {
    console.warn('⚠ No PDF files found. Check the KB directory path.');
    process.exit(0);
  }
  
  const metadata: DocumentMetadata[] = [];
  
  for (let i = 0; i < pdfFiles.length; i++) {
    const pdfPath = pdfFiles[i];
    process.stdout.write(`[${i + 1}/${pdfFiles.length}] `);
    const docMeta = await extractPDFToText(pdfPath);
    if (docMeta) {
      metadata.push(docMeta);
      console.log(`✓ ${path.relative(KB_BASE_PATH, pdfPath)}`);
    }
  }
  
  // Save metadata
  fs.writeFileSync(METADATA_PATH, JSON.stringify(metadata, null, 2), 'utf-8');
  
  console.log(`\n✅ Extraction complete!`);
  console.log(`   - ${metadata.length} documents extracted`);
  console.log(`   - Text files: ${TEXT_OUTPUT_PATH}`);
  console.log(`   - Metadata: ${METADATA_PATH}`);
}

main().catch(console.error);

