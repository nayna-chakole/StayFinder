/**
 * StayFinder Currency Routes
 */

import express from 'express';
import { getRates, detectLocale, convert } from '../controllers/currency.controller.js';

const router = express.Router();

router.get('/rates', getRates);
router.get('/detect', detectLocale);
router.get('/convert', convert);

export default router;
