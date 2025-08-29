import prisma from '@config/db';
import env from '@config/env';
import logger from '@config/winston';

import { BadRequestError } from '@core/error.classes';
import type { File } from '@prisma/client';
import { calculatePagination, createPaginationMeta } from '@utils/pagination.util';
import { CloudinaryStorageService } from '@utils/storage/cloudinary.storage';
import { LocalStorageService } from '@utils/storage/local.storage';
import { S3StorageService } from '@utils/storage/s3.storage';
import type { IStorageService } from '@utils/storage/storage.interface';

interface FileFilters {
  searchTerm?: string;
  mimeType?: string;
  provider?: string;
  uploadedBy?: string;
  delete?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

interface PaginatedResult<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
}

export class FileService {
  private storageService: IStorageService;

  constructor() {
    switch (env.STORAGE_TYPE) {
      case 'S3':
        this.storageService = new S3StorageService();
        break;
      case 'CLOUDINARY':
        this.storageService = new CloudinaryStorageService();
        break;
      case 'LOCAL':
      default:
        this.storageService = new LocalStorageService();
        break;
    }
    logger.info(`Using storage type: ${env.STORAGE_TYPE || 'LOCAL'}`);
  }

  /**
   * Upload file and create DB record
   */
  async uploadFile(file: Express.Multer.File, userId: string): Promise<File> {
    if (!file) {
      throw new BadRequestError('No file provided for upload.');
    }

    // 1️⃣ Upload to storage service
    const uploadedFile = await this.storageService.uploadFile(file, userId);

    // 2️⃣ Save record in DB
    const newFile = await prisma.file.create({
      data: {
        url: uploadedFile.url,
        filename: uploadedFile.filename,
        mimeType: uploadedFile.mimeType,
        size: uploadedFile.size,
        provider: uploadedFile.provider,
      },
    });

    return newFile;
  }

  /**
   * Fetch a file record by ID
   */
  async getFileById(fileId: string): Promise<File> {
    const file = await prisma.file.findUnique({ where: { id: fileId } });
    if (!file) {
      throw new BadRequestError('File not found.');
    }
    return file;
  }

  /**
   * Get a file stream from storage
   */
  async getFileStream(
    fileId: string,
  ): Promise<{ stream: NodeJS.ReadableStream; mimeType: string; filename: string }> {
    const fileRecord = await prisma.file.findUnique({ where: { id: fileId } });
    if (!fileRecord) {
      throw new BadRequestError('File not found.');
    }

    return this.storageService.getFileStream(fileRecord.id);
  }

  /**
   * Delete a file (both DB + storage)
   */
  async deleteFile(fileId: string): Promise<void> {
    const fileRecord = await prisma.file.findUnique({ where: { id: fileId } });
    if (!fileRecord) {
      throw new BadRequestError('File not found.');
    }

    // Delete from storage
    await this.storageService.deleteFile(fileRecord.id);

    // Delete from DB
    await prisma.file.delete({ where: { id: fileId } });
  }

  /**
   * Optional: List all files for a user
   */
  async getUserFiles(userId: string): Promise<File[]> {
    return prisma.file.findMany({
      where: { uploadedById: userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get all files with pagination, filtering, and sorting
   */
  async getAll(filters: FileFilters = {}): Promise<PaginatedResult<File>> {
    const {
      searchTerm,
      delete: isDelete,
      sortBy,
      sortOrder,
      page,
      limit,
      ...filtersData
    } = filters;

    // Set default values
    const shouldIncludeDeleted = isDelete !== 'YES';

    // Build search conditions
    const andConditions: any[] = [];

    if (searchTerm) {
      const searchConditions = [
        { filename: { contains: searchTerm, mode: 'insensitive' as const } },
        { mimeType: { contains: searchTerm, mode: 'insensitive' as const } },
        { url: { contains: searchTerm, mode: 'insensitive' as const } },
      ];
      andConditions.push({ OR: searchConditions });
    }

    // Build filter conditions
    if (Object.keys(filtersData).length) {
      const filterConditions: any[] = [];
      Object.entries(filtersData).forEach(([field, value]) => {
        if (field === 'uploadedBy' && typeof value === 'string') {
          filterConditions.push({ uploadedById: value });
        } else if (typeof value === 'string') {
          filterConditions.push({ [field]: value });
        }
      });
      if (filterConditions.length > 0) {
        andConditions.push({ AND: filterConditions });
      }
    }

    // Add soft delete filter
    if (shouldIncludeDeleted) {
      andConditions.push({ deletedAt: null });
    }

    const whereConditions = andConditions.length > 0 ? { AND: andConditions } : {};

    // Calculate pagination
    const paginationOptions = {
      page: page || 1,
      limit: limit || 10,
      sortBy: sortBy,
      sortOrder: sortOrder || 'desc',
    };

    const {
      page: currentPage,
      limit: currentLimit,
      skip,
      sortBy: currentSortBy,
      sortOrder: currentSortOrder,
    } = calculatePagination(paginationOptions);

    // Build sort conditions
    const sortConditions: any = {};
    if (currentSortBy && currentSortOrder) {
      sortConditions[currentSortBy] = currentSortOrder;
    } else {
      sortConditions.createdAt = 'desc'; // Default sort
    }

    // Execute query
    const [files, total] = await Promise.all([
      prisma.file.findMany({
        where: whereConditions,
        include: {
          uploadedBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: sortConditions,
        skip,
        take: currentLimit,
      }),
      prisma.file.count({ where: whereConditions }),
    ]);

    const pagination = createPaginationMeta(total, currentPage, currentLimit);

    return {
      data: files,
      pagination,
    };
  }
}
