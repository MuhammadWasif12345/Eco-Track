import { Router, Request, Response } from 'express';
import { Logger } from '../utils/logger';

const router = Router();

router.post('/crash', (req: Request, res: Response) => {
  const { message, stack, url, userAgent, timestamp, source } = req.body;
  Logger.error(source || 'frontend', message || 'Crash report received', {
    stack,
    url,
    userAgent,
    clientTimestamp: timestamp
  });
  return res.json({ success: true, message: 'Crash logged successfully' });
});

export default router;
