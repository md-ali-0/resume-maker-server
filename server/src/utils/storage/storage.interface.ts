import type { File } from "@prisma/client";

export interface IStorageService {
  uploadFile(file: Express.Multer.File, userId: string): Promise<File>
  getFileStream(fileId: string): Promise<{ stream: NodeJS.ReadableStream; mimeType: string; filename: string }>
  deleteFile(fileId: string): Promise<void>
}
