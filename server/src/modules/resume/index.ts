import { Router } from 'express';
import resumeRoutes from './resume.routes';

const router = Router();

// Mount resume routes
router.use('/resumes', resumeRoutes);

export default router;