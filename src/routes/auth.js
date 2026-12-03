import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import * as auth from '../controllers/authController.js';

const router = Router();

router.post('/register', auth.register);
router.post('/login', auth.login);
router.post('/refresh', auth.refresh); // no auth middleware: accepts an expired token inside the refresh window
router.post('/logout', authenticate, auth.logout);
router.get('/me', authenticate, auth.me);

export default router;
