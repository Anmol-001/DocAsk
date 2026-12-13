import { DocumentModel, IDocument } from '../models/Document';
import { DocumentChunk } from '../models/DocumentChunk';
import mongoose from 'mongoose';
import fs from 'fs';
import { EmbeddingService } from './embeddingService';
import { chunkPages } from './chunking';
import { extractPdfPages } from './pdfText';

const IN_PROGRESS_STATUSES: IDocument['status'][] = ['UPLOADED', 'EXTRACTING', 'CHUNKING', 'EMBEDDING'];

export class IngestionService {
  private static embeddingService = new EmbeddingService();
  /**
   * Processes a PDF file: extracts text, cleans, chunks, and persists to DB.
   */
  public static async processPdf(
    filePath: string,
    documentId: mongoose.Types.ObjectId,
    userId: mongoose.Types.ObjectId
  ): Promise<void> {
    let chunksInserted = false;
    try {
      // 1. Update status to EXTRACTING
      await DocumentModel.findByIdAndUpdate(documentId, { status: 'EXTRACTING' });

      // 2. Extract text, one entry per page
      const pages = await extractPdfPages(await fs.promises.readFile(filePath));

      // 3. Clean/Normalize text
      const cleanedDocs = pages.map((doc) => {
        return {
          ...doc,
          content: doc.content.replace(/\0/g, '').replace(/\r\n/g, '\n').trim(),
        };
      });

      // 4. Update status to CHUNKING
      await DocumentModel.findByIdAndUpdate(documentId, { status: 'CHUNKING' });

      // 5. Chunking
      const chunksToInsert = chunkPages(cleanedDocs, { chunkSize: 1000, chunkOverlap: 200 }).map((chunk, index) => ({
        ...chunk,
        documentId,
        userId,
        chunkIndex: index,
      }));

      // A scanned or image-only PDF has no text layer. Marking it READY would leave a
      // document that can never answer anything, so fail it with a clear reason.
      if (chunksToInsert.length === 0) {
        throw new Error('No selectable text was found in this PDF (it may be a scanned image).');
      }

      // 6. Persist chunks in MongoDB
      const insertedChunks = await DocumentChunk.insertMany(chunksToInsert);
      chunksInserted = true;

      // 7. Update status to EMBEDDING
      await DocumentModel.findByIdAndUpdate(documentId, { status: 'EMBEDDING' });

      // 8. Generate embeddings in batches. Every chunk must get one: a chunk without an
      // embedding is invisible to vector search, so a partial or empty result fails the document.
      const textsToEmbed = insertedChunks.map(chunk => chunk.text);
      const batchSize = 100;
      let allEmbeddings: number[][] = [];

      for (let i = 0; i < textsToEmbed.length; i += batchSize) {
        const batch = textsToEmbed.slice(i, i + batchSize);
        const batchEmbeddings = await this.embeddingService.generateEmbeddings(batch);
        allEmbeddings = allEmbeddings.concat(batchEmbeddings);
      }

      if (allEmbeddings.length !== insertedChunks.length) {
        throw new Error(
          allEmbeddings.length === 0
            ? 'No embeddings were generated (check GEMINI_API_KEY).'
            : `Embedding count mismatch: ${allEmbeddings.length} embeddings for ${insertedChunks.length} chunks.`
        );
      }

      const bulkOps = insertedChunks.map((chunk, index) => ({
        updateOne: {
          filter: { _id: chunk._id },
          update: { $set: { embedding: allEmbeddings[index] } }
        }
      }));
      await DocumentChunk.bulkWrite(bulkOps);

      // 9. Update status to READY
      await DocumentModel.findByIdAndUpdate(documentId, { status: 'READY' });
    } catch (error: any) {
      console.error(`Processing failed for document ${documentId}:`, error.stack || error);
      try {
        // Remove chunks from a failed run so they don't linger without embeddings.
        if (chunksInserted) {
          await DocumentChunk.deleteMany({ documentId });
        }
        await DocumentModel.findByIdAndUpdate(documentId, {
          status: 'PROCESSING_FAILED',
          errorMessage: error.message || 'Unknown processing error',
        });
      } catch (updateError) {
        console.error(`Could not record the failure for document ${documentId}:`, updateError);
      }
    } finally {
      // Clean up the temporary file
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
  }

  /**
   * Processing runs inside the server process, so a restart or redeploy mid-way leaves the
   * document stuck in an in-progress status forever (the uploaded temp file is gone too).
   * Mark documents that have been in progress longer than any real run as failed, so the
   * app tells the user to upload again instead of showing "Indexing" indefinitely.
   */
  public static async failInterruptedDocuments(olderThanMinutes = 15): Promise<number> {
    const cutoff = new Date(Date.now() - olderThanMinutes * 60 * 1000);
    const result = await DocumentModel.updateMany(
      { status: { $in: IN_PROGRESS_STATUSES }, uploadedAt: { $lt: cutoff } },
      { $set: { status: 'PROCESSING_FAILED', errorMessage: 'Processing was interrupted by a server restart. Upload the PDF again.' } }
    );
    if (result.modifiedCount > 0) {
      console.warn(`Marked ${result.modifiedCount} interrupted document(s) as failed.`);
    }
    return result.modifiedCount;
  }

  /** Run the sweep now and every 15 minutes. The timer never keeps the process alive. */
  public static startInterruptedDocumentSweeps(): void {
    const sweep = () => this.failInterruptedDocuments().catch(err => console.error('Interrupted-document sweep failed:', err));
    sweep();
    setInterval(sweep, 15 * 60 * 1000).unref();
  }
}
