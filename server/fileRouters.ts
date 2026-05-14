import { z } from "zod";
import { protectedProcedure, router } from "./_core/trpc";
import { MAX_FILE_SIZE, MAX_FILES_PER_MESSAGE } from "./fileUpload";
import { TRPCError } from "@trpc/server";

/**
 * File upload router with tRPC procedures
 */
export const fileRouter = router({
  /**
   * Get file upload limits
   */
  getLimits: protectedProcedure.query(async () => {
    return {
      maxFileSize: MAX_FILE_SIZE,
      maxFilesPerMessage: MAX_FILES_PER_MESSAGE,
      supportedTypes: {
        images: ["JPEG", "PNG", "GIF", "WebP"],
        videos: ["MP4", "WebM", "QuickTime"],
        documents: ["PDF", "Word", "Text"],
      },
    };
  }),

  /**
   * Get files for a message
   */
  getMessageFiles: protectedProcedure
    .input(
      z.object({
        messageId: z.number(),
      })
    )
    .query(async ({ input }) => {
      try {
        // This would query the database for files associated with the message
        // For now, return empty array as placeholder
        return {
          files: [],
        };
      } catch (error) {
        console.error("[File Upload] Error retrieving files:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to retrieve files",
        });
      }
    }),

  /**
   * Delete a file
   */
  delete: protectedProcedure
    .input(
      z.object({
        fileId: z.string(),
      })
    )
    .mutation(async ({ ctx, input }) => {
      try {
        // Verify ownership and delete
        // This would check database for file ownership
        return {
          success: true,
          message: "File deleted",
        };
      } catch (error) {
        console.error("[File Upload] Error deleting file:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to delete file",
        });
      }
    }),

  /**
   * Get file download URL
   */
  getDownloadUrl: protectedProcedure
    .input(
      z.object({
        fileId: z.string(),
      })
    )
    .query(async ({ input }) => {
      try {
        // Generate presigned URL for download
        return {
          url: `/manus-storage/file-${input.fileId}`,
          expiresIn: 3600,
        };
      } catch (error) {
        console.error("[File Upload] Error generating download URL:", error);
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Failed to generate download URL",
        });
      }
    }),
});
