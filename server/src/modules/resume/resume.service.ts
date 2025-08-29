import { Prisma, ResumeStatus, Visibility } from '@prisma/client';
import prisma from '@config/db';
import logger from '@config/winston';
import { NotFoundError, UnauthorizedError } from '@core/error.classes';
import { generateSlug } from '@utils/slug.util';
import { createPaginationMeta } from '@utils/pagination.util';

class ResumeService {
  /**
   * Create a new resume
   */
  async createResume(userId: string, data: any) {
    try {
      // Generate a unique slug
      const baseSlug = generateSlug(data.title || 'untitled-resume');
      const slug = await this.generateUniqueSlug(baseSlug);
      
      const resumeData = {
        ...data,
        userId,
        slug,
        title: data.title || 'Untitled Resume',
      };
      
      const resume = await prisma.resume.create({
        data: resumeData,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          template: true,
        },
      });
      
      return resume;
    } catch (error) {
      logger.error('Error creating resume:', error);
      throw error;
    }
  }

  /**
   * Get all resumes for a user
   */
  async getUserResumes(userId: string, page: number = 1, limit: number = 10) {
    try {
      const skip = (page - 1) * limit;
      
      const [resumes, total] = await Promise.all([
        prisma.resume.findMany({
          where: {
            userId,
            deletedAt: null,
          },
          include: {
            template: true,
            _count: {
              select: {
                likes: true,
                bookmarks: true,
                comments: true,
              },
            },
          },
          orderBy: {
            updatedAt: 'desc',
          },
          skip,
          take: limit,
        }),
        prisma.resume.count({
          where: {
            userId,
            deletedAt: null,
          },
        }),
      ]);
      
      return {
        data: resumes,
        pagination: createPaginationMeta(total, page, limit),
      };
    } catch (error) {
      logger.error('Error fetching user resumes:', error);
      throw error;
    }
  }

  /**
   * Get a specific resume by ID
   */
  async getResumeById(id: string, userId: string) {
    try {
      const resume = await prisma.resume.findUnique({
        where: {
          id,
          deletedAt: null,
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          template: true,
          sections: {
            orderBy: {
              order: 'asc',
            },
          },
          _count: {
            select: {
              likes: true,
              bookmarks: true,
              comments: true,
            },
          },
        },
      });
      
      if (!resume) {
        throw new NotFoundError('Resume not found');
      }
      
      // Check if user has permission to view this resume
      if (resume.userId !== userId && resume.visibility !== Visibility.PUBLIC) {
        throw new UnauthorizedError('You do not have permission to view this resume');
      }
      
      return resume;
    } catch (error) {
      logger.error('Error fetching resume:', error);
      throw error;
    }
  }

  /**
   * Update a resume
   */
  async updateResume(id: string, userId: string, data: any) {
    try {
      // Check if resume exists and belongs to user
      const existingResume = await prisma.resume.findUnique({
        where: {
          id,
          userId,
          deletedAt: null,
        },
      });
      
      if (!existingResume) {
        throw new NotFoundError('Resume not found');
      }
      
      // Generate new slug if title changed
      let slug = existingResume.slug;
      if (data.title && data.title !== existingResume.title) {
        const baseSlug = generateSlug(data.title);
        slug = await this.generateUniqueSlug(baseSlug, id);
      }
      
      const updateData = {
        ...data,
        slug,
      };
      
      const resume = await prisma.resume.update({
        where: {
          id,
        },
        data: updateData,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          template: true,
        },
      });
      
      return resume;
    } catch (error) {
      logger.error('Error updating resume:', error);
      throw error;
    }
  }

  /**
   * Delete a resume (soft delete)
   */
  async deleteResume(id: string, userId: string) {
    try {
      // Check if resume exists and belongs to user
      const existingResume = await prisma.resume.findUnique({
        where: {
          id,
          userId,
          deletedAt: null,
        },
      });
      
      if (!existingResume) {
        throw new NotFoundError('Resume not found');
      }
      
      await prisma.resume.update({
        where: {
          id,
        },
        data: {
          deletedAt: new Date(),
        },
      });
    } catch (error) {
      logger.error('Error deleting resume:', error);
      throw error;
    }
  }

  /**
   * Publish a resume
   */
  async publishResume(id: string, userId: string) {
    try {
      // Check if resume exists and belongs to user
      const existingResume = await prisma.resume.findUnique({
        where: {
          id,
          userId,
          deletedAt: null,
        },
      });
      
      if (!existingResume) {
        throw new NotFoundError('Resume not found');
      }
      
      const resume = await prisma.resume.update({
        where: {
          id,
        },
        data: {
          status: ResumeStatus.PUBLISHED,
          publishedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
          template: true,
        },
      });
      
      return resume;
    } catch (error) {
      logger.error('Error publishing resume:', error);
      throw error;
    }
  }

  /**
   * Get public resumes
   */
  async getPublicResumes(page: number = 1, limit: number = 10, search?: string) {
    try {
      const skip = (page - 1) * limit;
      
      const where: Prisma.ResumeWhereInput = {
        visibility: Visibility.PUBLIC,
        status: ResumeStatus.PUBLISHED,
        deletedAt: null,
      };
      
      if (search) {
        where.OR = [
          {
            title: {
              contains: search,
              mode: 'insensitive',
            },
          },
          {
            description: {
              contains: search,
              mode: 'insensitive',
            },
          },
        ];
      }
      
      const [resumes, total] = await Promise.all([
        prisma.resume.findMany({
          where,
          include: {
            user: {
              select: {
                id: true,
                name: true,
              },
            },
            template: true,
            _count: {
              select: {
                likes: true,
                bookmarks: true,
                comments: true,
              },
            },
          },
          orderBy: {
            publishedAt: 'desc',
          },
          skip,
          take: limit,
        }),
        prisma.resume.count({
          where,
        }),
      ]);
      
      return {
        data: resumes,
        pagination: createPaginationMeta(total, page, limit),
      };
    } catch (error) {
      logger.error('Error fetching public resumes:', error);
      throw error;
    }
  }

  /**
   * Generate a unique slug for a resume
   */
  private async generateUniqueSlug(baseSlug: string, excludeId?: string): Promise<string> {
    let slug = baseSlug;
    let counter = 1;
    
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const existingResume = await prisma.resume.findFirst({
        where: {
          slug,
          NOT: excludeId ? { id: excludeId } : undefined,
        },
      });
      
      if (!existingResume) {
        break;
      }
      
      slug = `${baseSlug}-${counter}`;
      counter++;
    }
    
    return slug;
  }
}

export default new ResumeService();