import { Request, Response } from 'express';
import ResumeService from './resume.service';
import { successResponse, paginatedResponse } from '@core/response.util';
import { BaseController } from '@core/base.controller';
import logger from '@config/winston';
import { NotFoundError, UnauthorizedError } from '@core/error.classes';

class ResumeController extends BaseController<any> {
  constructor() {
    // Call parent constructor with null service since we're not using the base service pattern
    super(null as any);
  }

  /**
   * Create a new resume
   */
  createResume = async (req: Request, res: Response, next: any) => {
    try {
      const userId = req.user?.id;
      const resumeData = req.body;
      
      const resume = await ResumeService.createResume(userId!, resumeData);
      
      successResponse(res, 'Resume created successfully', resume, 201);
    } catch (error) {
      logger.error('Error creating resume:', error);
      next(error);
    }
  }

  /**
   * Get all resumes for a user
   */
  getUserResumes = async (req: Request, res: Response, next: any) => {
    try {
      const userId = req.user?.id;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      
      const result = await ResumeService.getUserResumes(userId!, page, limit);
      
      paginatedResponse(res, 'Resumes retrieved successfully', result);
    } catch (error) {
      logger.error('Error fetching user resumes:', error);
      next(error);
    }
  }

  /**
   * Get a specific resume by ID
   */
  getResumeById = async (req: Request, res: Response, next: any) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      const resume = await ResumeService.getResumeById(id, userId!);
      
      successResponse(res, 'Resume retrieved successfully', resume);
    } catch (error) {
      logger.error('Error fetching resume:', error);
      next(error);
    }
  }

  /**
   * Update a resume
   */
  updateResume = async (req: Request, res: Response, next: any) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      const updateData = req.body;
      
      const resume = await ResumeService.updateResume(id, userId!, updateData);
      
      successResponse(res, 'Resume updated successfully', resume);
    } catch (error) {
      logger.error('Error updating resume:', error);
      next(error);
    }
  }

  /**
   * Delete a resume
   */
  deleteResume = async (req: Request, res: Response, next: any) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      await ResumeService.deleteResume(id, userId!);
      
      successResponse(res, 'Resume deleted successfully', null);
    } catch (error) {
      logger.error('Error deleting resume:', error);
      next(error);
    }
  }

  /**
   * Publish a resume
   */
  publishResume = async (req: Request, res: Response, next: any) => {
    try {
      const { id } = req.params;
      const userId = req.user?.id;
      
      const resume = await ResumeService.publishResume(id, userId!);
      
      successResponse(res, 'Resume published successfully', resume);
    } catch (error) {
      logger.error('Error publishing resume:', error);
      next(error);
    }
  }

  /**
   * Get public resumes
   */
  getPublicResumes = async (req: Request, res: Response, next: any) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const search = req.query.search as string;
      
      const result = await ResumeService.getPublicResumes(page, limit, search);
      
      paginatedResponse(res, 'Public resumes retrieved successfully', result);
    } catch (error) {
      logger.error('Error fetching public resumes:', error);
      next(error);
    }
  }
}

export default new ResumeController();