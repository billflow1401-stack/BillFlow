const test = require('node:test');
const assert = require('node:assert');
const mongoose = require('mongoose');
const pdfParse = require('pdf-parse');

const Money = require('../src/utils/money');
const { serializeMonetary } = require('../src/utils/serializer');
const Invoice = require('../src/models/Invoice');
const { calculateGST } = require('../src/services/gstCalculation.service');
const { generateInvoicePdf } = require('../src/services/pdf.service');
const {
  createDraftInvoiceSchema,
  updateDraftInvoiceSchema,
  calculateInvoiceSchema
} = require('../src/validators/invoice.validator');

test('Money signed vs unsigned behavior preserves strict defaults', () => {
  assert.throws(() => Money.parseInput('-2500'), /non-negative monetary amount/);
  assert.strictEqual(Money.parseInput('-2500', { allowNegative: true }), '-2500.00');
  assert.strictEqual(Money.parseInput('-2500.5', { allowNegative: true }), '-2500.50');
  assert.strictEqual(Money.parseInput('-0.00', { allowNegative: true }), '0.00');
  assert.throws(() => Money.parseInput('-2500.123', { allowNegative: true }), /at most 2 decimal places/);

  const d128 = Money.toDecimal128('-2500.50', { allowNegative: true });
  assert.strictEqual(Money.fromDecimal128(d128, { allowNegative: true }), '-2500.50');
});

test('serializeMonetary serializes valid signed decimals and rejects excess precision', () => {
  const doc = {
    unitPrice: mongoose.Types.Decimal128.fromString('-2500.00'),
    lineTotal: mongoose.Types.Decimal128.fromString('-2500.00'),
    grandTotal: mongoose.Types.Decimal128.fromString('4000.00')
  };
  const out = serializeMonetary(doc);
  assert.strictEqual(out.unitPrice, '-2500.00');
  assert.strictEqual(out.lineTotal, '-2500.00');
  assert.strictEqual(out.grandTotal, '4000.00');

  assert.throws(() => serializeMonetary({ unitPrice: '-2500.555' }), /SERIALIZATION_PRECISION_ERROR/);
});

test('Invoice validators allow negative unitPriceOverride while keeping discount non-negative', () => {
  const validPayload = {
    billingMode: 'General',
    items: [
      { name: 'Motor installation', type: 'Service', quantity: 1, discount: '500', unitPriceOverride: '7000.00' },
      { name: 'Old motor buyback', type: 'Product', quantity: 1, discount: '0.00', unitPriceOverride: '-2500' }
    ]
  };
  const parsedCalc = calculateInvoiceSchema.parse(validPayload);
  assert.strictEqual(parsedCalc.items[1].unitPriceOverride, '-2500.00');

  const parsedDraft = createDraftInvoiceSchema.parse({
    ...validPayload,
    date: new Date().toISOString()
  });
  assert.strictEqual(parsedDraft.items[1].unitPriceOverride, '-2500.00');

  const parsedUpdate = updateDraftInvoiceSchema.parse({ items: validPayload.items });
  assert.strictEqual(parsedUpdate.items[1].unitPriceOverride, '-2500.00');

  assert.throws(() => calculateInvoiceSchema.parse({
    billingMode: 'General',
    items: [{ name: 'Bad decimal', quantity: 1, discount: '0', unitPriceOverride: '-2500.123' }]
  }));

  assert.throws(() => calculateInvoiceSchema.parse({
    billingMode: 'General',
    items: [{ name: 'Negative discount', quantity: 1, discount: '-50', unitPriceOverride: '500' }]
  }));
});

test('calculateGST handles negative amounts cleanly with odd-paise closure', () => {
  const nonGst = calculateGST({
    amount: '-2500.00',
    gstRate: 0,
    pricingMode: 'EXCLUSIVE',
    supplyType: 'INTRA_STATE',
    taxTreatment: 'NON_GST'
  });
  assert.strictEqual(nonGst.taxableAmount, '-2500.00');
  assert.strictEqual(nonGst.totalGST, '0.00');
  assert.strictEqual(nonGst.total, '-2500.00');

  const gst18 = calculateGST({
    amount: '-1000.00',
    gstRate: 18,
    pricingMode: 'EXCLUSIVE',
    supplyType: 'INTRA_STATE',
    taxTreatment: 'TAXABLE'
  });
  assert.strictEqual(gst18.taxableAmount, '-1000.00');
  assert.strictEqual(gst18.cgst, '-90.00');
  assert.strictEqual(gst18.sgst, '-90.00');
  assert.strictEqual(gst18.totalGST, '-180.00');
  assert.strictEqual(gst18.total, '-1180.00');

  const oddPaise = calculateGST({
    amount: '-1.00',
    gstRate: 5,
    pricingMode: 'EXCLUSIVE',
    supplyType: 'INTRA_STATE',
    taxTreatment: 'TAXABLE'
  });
  assert.strictEqual(oddPaise.totalGST, '-0.05');
  assert.strictEqual(
    (Number(oddPaise.cgst) + Number(oddPaise.sgst)).toFixed(2),
    oddPaise.totalGST
  );
});

test('Invoice Mongoose model accepts deduction items and guards grandTotal & mismatched positive/negative lines', async () => {
  const validInv = new Invoice({
    businessId: new mongoose.Types.ObjectId(),
    invoiceNumber: 'INV-DEDUCT-1',
    date: new Date(),
    customerSnapshot: { name: 'Walk-in / Counter Sale' },
    businessSnapshot: { name: 'Rajesh Borewell' },
    items: [
      {
        name: 'Borewell uninstallation and install',
        type: 'Service',
        quantity: 1,
        unitPrice: '7000.00',
        discount: '500.00',
        gstRate: 0,
        taxableValue: '6500.00',
        taxAmount: '0.00',
        lineTotal: '6500.00'
      },
      {
        name: 'Old motor parts buyback',
        type: 'Product',
        quantity: 1,
        unitPrice: '-2500.00',
        discount: '0.00',
        gstRate: 0,
        taxableValue: '-2500.00',
        taxAmount: '0.00',
        lineTotal: '-2500.00'
      }
    ],
    summary: {
      subTotal: '4500.00',
      discountTotal: '500.00',
      taxableTotal: '4000.00',
      taxTotal: '0.00',
      grandTotal: '4000.00'
    },
    paymentStatus: { balanceDue: '4000.00' }
  });

  const errValid = await validInv.validate().catch(e => e);
  assert.strictEqual(errValid, undefined, 'Valid invoice with negative buyback line item must pass schema validation');

  const invalidGrandTotalInv = new Invoice({
    businessId: new mongoose.Types.ObjectId(),
    invoiceNumber: 'INV-NEG-GT',
    date: new Date(),
    customerSnapshot: { name: 'Walk-in / Counter Sale' },
    businessSnapshot: { name: 'Rajesh Borewell' },
    items: [{
      name: 'Old parts',
      type: 'Product',
      quantity: 1,
      unitPrice: '-2500.00',
      gstRate: 0,
      taxableValue: '-2500.00',
      taxAmount: '0.00',
      lineTotal: '-2500.00'
    }],
    summary: {
      subTotal: '-2500.00',
      discountTotal: '0.00',
      taxableTotal: '-2500.00',
      taxTotal: '0.00',
      grandTotal: '-2500.00'
    },
    paymentStatus: { balanceDue: '0.00' }
  });
  const errGt = await invalidGrandTotalInv.validate().catch(e => e);
  assert.ok(errGt.errors['summary.grandTotal'], 'Negative grandTotal must fail schema validation');
});

test('pdf.service generates valid PDF displaying deduction line amounts accurately', async () => {
  const sampleInv = {
    invoiceNumber: 'INV-DEDUCT-99',
    date: new Date('2026-12-12T10:00:00Z'),
    status: 'Unpaid',
    billingMode: 'General',
    placeOfSupply: 'Maharashtra',
    placeOfSupplyStateCode: '27',
    customerSnapshot: { name: 'Test Client' },
    businessSnapshot: { name: 'Rajesh Borewell', state: 'Maharashtra' },
    items: [
      {
        name: 'Borewell Installation',
        quantity: 1,
        unit: 'unit',
        unitPrice: '7000.00',
        discount: '500.00',
        taxableValue: '6500.00',
        gstRate: 0,
        taxAmount: '0.00',
        lineTotal: '6500.00'
      },
      {
        name: 'Old Pump Buyback',
        quantity: 1,
        unit: 'unit',
        unitPrice: '-2500.00',
        discount: '0.00',
        taxableValue: '-2500.00',
        gstRate: 0,
        taxAmount: '0.00',
        lineTotal: '-2500.00'
      }
    ],
    summary: {
      subTotal: '4500.00',
      discountTotal: '500.00',
      taxableTotal: '4000.00',
      cgstTotal: '0.00',
      sgstTotal: '0.00',
      igstTotal: '0.00',
      taxTotal: '0.00',
      grandTotal: '4000.00'
    },
    paymentStatus: { paidAmount: '0.00', balanceDue: '4000.00' }
  };

  const docStream = await generateInvoicePdf(sampleInv, { type: 'clean' });
  const chunks = [];
  await new Promise((resolve, reject) => {
    docStream.on('data', chunk => chunks.push(chunk));
    docStream.on('end', resolve);
    docStream.on('error', reject);
    docStream.end();
  });
  const buf = Buffer.concat(chunks);
  assert.strictEqual(buf.toString('utf8', 0, 5), '%PDF-');
  const parsed = await pdfParse(buf);
  assert.ok(!parsed.text.includes('[Invalid Amount]'), 'PDF must never contain [Invalid Amount]');
  assert.ok(parsed.text.includes('-₹2,500.00'), 'PDF must display -₹2,500.00 deduction amount');
  assert.ok(parsed.text.includes('₹4,000.00'), 'PDF must display ₹4,000.00 grand total');
});
