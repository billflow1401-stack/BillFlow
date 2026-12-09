const express = require('express');
const { protect } = require('../../middleware/auth');
const invoiceController = require('../../controllers/invoice.controller');
const validateRequest = require('../../middleware/validateRequest');
const validateObjectId = require('../../middleware/validateObjectId');
const { createDraftInvoiceSchema, updateDraftInvoiceSchema, calculateInvoiceSchema, invoiceQuerySchema, cancelInvoiceSchema } = require('../../validators/invoice.validator');

const router = express.Router();

// Public verification and receipt endpoints (accessible without login for QR scan, public verify portal, and WhatsApp)
router.get('/public/verify/:code', invoiceController.publicVerify);
router.get('/public/pdf/:code', invoiceController.publicDownloadPdf);

// All subsequent invoice routes require authentication
router.use(protect);

router.post('/calculate', validateRequest(calculateInvoiceSchema), invoiceController.calculatePreview);
router.get('/:id/pdf', validateObjectId('id'), invoiceController.downloadPdf);
router.post('/:id/finalize', validateObjectId('id'), invoiceController.finalize);
router.post('/:id/cancel', validateObjectId('id'), validateRequest(cancelInvoiceSchema), invoiceController.cancel);

router.route('/')
  .get(validateRequest(invoiceQuerySchema, 'query'), invoiceController.getInvoices)
  .post(validateRequest(createDraftInvoiceSchema), invoiceController.createDraft);

router.route('/:id')
  .all(validateObjectId('id'))
  .get(invoiceController.getInvoiceById)
  .patch(validateRequest(updateDraftInvoiceSchema), invoiceController.updateDraft);

// Payment routes for a specific invoice
router.use('/:invoiceId/payments', validateObjectId('invoiceId'), require('./payment.route'));

module.exports = router;
