import { Router } from 'express';
import { getHealthStatus } from '../controllers/health.controller';
import { asyncHandler } from '../middlewares/errorHandler';

export const healthRouter = Router();

// GET /api/health
healthRouter.get('/', asyncHandler(getHealthStatus));
