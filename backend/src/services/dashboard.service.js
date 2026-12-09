const mongoose = require('mongoose');
const Invoice = require('../models/Invoice');
const Payment = require('../models/Payment');
const Item = require('../models/Item');
const Customer = require('../models/Customer');
const Money = require('../utils/money');
const env = require('../config/env');
const { getBounds } = require('../utils/timezone');
const { serializeMonetary } = require('../utils/serializer');

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Get high-level business dashboard summary
 * Date boundaries are dynamically computed inside MongoDB using the APP_TIMEZONE.
 * @param {string} businessId
 */
const getDashboardSummary = async (businessId) => {
  // Determine the current year and month in the target timezone
  const now = new Date();
  const timeZone = env.timezone; // Defaults to 'Asia/Kolkata'
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric' }).formatToParts(now);
  const currentYear = parseInt(parts.find(p => p.type === 'year').value, 10);
  const currentMonth = parseInt(parts.find(p => p.type === 'month').value, 10);

  // Month in JS is 0-indexed, so we subtract 1 from currentMonth
  const startDateStr = `${currentYear}-${String(currentMonth).padStart(2, '0')}-01`;
  // Next month calculation
  let nextYear = currentYear;
  let nextMonth = currentMonth + 1;
  if (nextMonth > 12) {
    nextMonth = 1;
    nextYear++;
  }
  const endDateStr = `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`;
  const { startBound, endBound } = getBounds(startDateStr, endDateStr, timeZone);

  // Build 6-month window descriptors (5 months back through current month)
  const trendMonths = [];
  for (let offset = 5; offset >= 0; offset--) {
    let y = currentYear;
    let m = currentMonth - offset;
    while (m <= 0) {
      m += 12;
      y -= 1;
    }
    const key = `${y}-${String(m).padStart(2, '0')}`;
    trendMonths.push({
      key,
      label: MONTH_NAMES[m - 1],
      fullLabel: `${MONTH_NAMES[m - 1]} ${y}`
    });
  }
  const trendStartStr = `${trendMonths[0].key}-01`;
  const { startBound: trendStartBound } = getBounds(trendStartStr, endDateStr, timeZone);

  // Build day-by-day descriptors for the current running calendar month
  const daysInMonth = new Date(Date.UTC(currentYear, currentMonth, 0)).getUTCDate();
  const currentMonthShort = MONTH_NAMES[currentMonth - 1];
  const trendDays = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const key = `${currentYear}-${String(currentMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    trendDays.push({
      key,
      day,
      label: String(day),
      fullLabel: `${String(day).padStart(2, '0')} ${currentMonthShort} ${currentYear}`
    });
  }

  const businessObjectId = new mongoose.Types.ObjectId(businessId);

  const lowStockExpr = {
    $and: [
      { $ne: [{ $type: "$currentStock" }, "null"] },
      { $ne: [{ $type: "$lowStockThreshold" }, "null"] },
      { $gt: ["$currentStock", 0] },
      { $lte: ["$currentStock", "$lowStockThreshold"] }
    ]
  };

  // 1-5. RUN CURRENT MONTH, LIFETIME, 6-MONTH TREND, INVENTORY & REMINDERS IN PARALLEL
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const reminderMatch = {
    businessId: businessObjectId,
    status: { $in: ['Partially Paid', 'Unpaid', 'Overdue'] },
    'paymentStatus.isSettled': { $ne: true },
    'paymentStatus.balanceDue': { $gt: Money.toDecimal128('0.00') },
    $or: [
      { date: { $lte: sevenDaysAgo } },
      { createdAt: { $lte: sevenDaysAgo } }
    ]
  };

  const [
    invoiceStats,
    paymentStats,
    lifetimeInvoiceStats,
    lifetimePaymentStats,
    monthlyInvoiceTrendAgg,
    monthlyPaymentTrendAgg,
    dailyInvoiceTrendAgg,
    dailyPaymentTrendAgg,
    paymentMixAgg,
    draftCount,
    customerCount,
    itemCount,
    settledCount,
    lowStockCount,
    outOfStockCount,
    lowStockItems,
    recentInvoices,
    overdueInvoices,
    overdueStats
  ] = await Promise.all([
    Invoice.aggregate([
      {
        $match: {
          businessId: businessObjectId,
          status: { $nin: ['Draft', 'Cancelled'] },
          date: { $gte: startBound, $lt: endBound }
        }
      },
      {
        $group: {
          _id: null,
          invoiceCount: { $sum: 1 },
          salesTotal: { $sum: "$summary.grandTotal" },
          outstandingAmount: { $sum: "$paymentStatus.balanceDue" },
          taxTotal: { $sum: "$summary.taxTotal" }
        }
      }
    ]),
    Payment.aggregate([
      {
        $match: {
          businessId: businessObjectId,
          paymentDate: { $gte: startBound, $lt: endBound }
        }
      },
      {
        $group: {
          _id: null,
          paidTotal: { $sum: "$amount" },
          paymentCount: { $sum: 1 }
        }
      }
    ]),
    Invoice.aggregate([
      {
        $match: {
          businessId: businessObjectId,
          status: { $nin: ['Draft', 'Cancelled'] }
        }
      },
      {
        $group: {
          _id: null,
          invoiceCount: { $sum: 1 },
          salesTotal: { $sum: "$summary.grandTotal" },
          outstandingAmount: { $sum: "$paymentStatus.balanceDue" },
          taxTotal: { $sum: "$summary.taxTotal" }
        }
      }
    ]),
    Payment.aggregate([
      {
        $match: {
          businessId: businessObjectId
        }
      },
      {
        $group: {
          _id: null,
          paidTotal: { $sum: "$amount" },
          paymentCount: { $sum: 1 }
        }
      }
    ]),
    Invoice.aggregate([
      {
        $match: {
          businessId: businessObjectId,
          status: { $nin: ['Draft', 'Cancelled'] },
          date: { $gte: trendStartBound, $lt: endBound }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date', timezone: timeZone } },
          salesTotal: { $sum: '$summary.grandTotal' },
          taxTotal: { $sum: '$summary.taxTotal' },
          invoiceCount: { $sum: 1 }
        }
      }
    ]),
    Payment.aggregate([
      {
        $match: {
          businessId: businessObjectId,
          paymentDate: { $gte: trendStartBound, $lt: endBound }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$paymentDate', timezone: timeZone } },
          paidTotal: { $sum: '$amount' }
        }
      }
    ]),
    Invoice.aggregate([
      {
        $match: {
          businessId: businessObjectId,
          status: { $nin: ['Draft', 'Cancelled'] },
          date: { $gte: startBound, $lt: endBound }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$date', timezone: timeZone } },
          salesTotal: { $sum: '$summary.grandTotal' },
          taxTotal: { $sum: '$summary.taxTotal' },
          invoiceCount: { $sum: 1 }
        }
      }
    ]),
    Payment.aggregate([
      {
        $match: {
          businessId: businessObjectId,
          paymentDate: { $gte: startBound, $lt: endBound }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$paymentDate', timezone: timeZone } },
          paidTotal: { $sum: '$amount' }
        }
      }
    ]),
    Payment.aggregate([
      {
        $match: {
          businessId: businessObjectId,
          amount: { $gt: Money.toDecimal128('0.00') }
        }
      },
      {
        $group: {
          _id: '$method',
          amount: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      },
      { $sort: { amount: -1, count: -1 } }
    ]),
    Invoice.countDocuments({ businessId: businessObjectId, status: 'Draft' }),
    Customer.countDocuments({ businessId: businessObjectId }),
    Item.countDocuments({ businessId: businessObjectId, isActive: true }),
    Invoice.countDocuments({ businessId: businessObjectId, status: 'Paid' }),
    Item.countDocuments({
      businessId: businessObjectId,
      type: 'Product',
      isActive: true,
      $expr: lowStockExpr
    }),
    Item.countDocuments({
      businessId: businessObjectId,
      type: 'Product',
      isActive: true,
      currentStock: 0
    }),
    Item.find({
      businessId: businessObjectId,
      type: 'Product',
      isActive: true,
      $expr: {
        $or: [
          { $eq: ['$currentStock', 0] },
          lowStockExpr
        ]
      }
    })
      .sort({ currentStock: 1, name: 1 })
      .limit(4)
      .select('name unit currentStock lowStockThreshold')
      .lean(),
    Invoice.find({ businessId: businessObjectId })
      .sort({ date: -1, createdAt: -1 })
      .limit(5)
      .select('invoiceNumber date customerSnapshot.name status summary.grandTotal')
      .lean(),
    Invoice.find(reminderMatch)
      .sort({ date: 1, createdAt: 1 })
      .limit(10)
      .select('invoiceNumber date createdAt dueDate customerSnapshot billingMode status summary.grandTotal paymentStatus digitalSignature')
      .lean(),
    Invoice.aggregate([
      { $match: reminderMatch },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          totalBalance: { $sum: "$paymentStatus.balanceDue" }
        }
      }
    ])
  ]);

  const invoiceData = invoiceStats[0] || { invoiceCount: 0, salesTotal: 0, outstandingAmount: 0, taxTotal: 0 };
  const paymentData = paymentStats[0] || { paidTotal: 0, paymentCount: 0 };
  const lifeInvData = lifetimeInvoiceStats[0] || { invoiceCount: 0, salesTotal: 0, outstandingAmount: 0, taxTotal: 0 };
  const lifePayData = lifetimePaymentStats[0] || { paidTotal: 0, paymentCount: 0 };

  const invoiceTrendMap = new Map(monthlyInvoiceTrendAgg.map(r => [r._id, r]));
  const paymentTrendMap = new Map(monthlyPaymentTrendAgg.map(r => [r._id, r]));

  const monthlyTrend = trendMonths.map((tm) => {
    const invRow = invoiceTrendMap.get(tm.key);
    const payRow = paymentTrendMap.get(tm.key);
    return {
      key: tm.key,
      label: tm.label,
      fullLabel: tm.fullLabel,
      salesTotal: invRow?.salesTotal || '0.00',
      taxTotal: invRow?.taxTotal || '0.00',
      invoiceCount: invRow?.invoiceCount || 0,
      paidTotal: payRow?.paidTotal || '0.00'
    };
  });

  const dailyInvoiceMap = new Map(dailyInvoiceTrendAgg.map(r => [r._id, r]));
  const dailyPaymentMap = new Map(dailyPaymentTrendAgg.map(r => [r._id, r]));

  const dailyTrend = trendDays.map((td) => {
    const invRow = dailyInvoiceMap.get(td.key);
    const payRow = dailyPaymentMap.get(td.key);
    return {
      key: td.key,
      day: td.day,
      label: td.label,
      fullLabel: td.fullLabel,
      salesTotal: invRow?.salesTotal || '0.00',
      taxTotal: invRow?.taxTotal || '0.00',
      invoiceCount: invRow?.invoiceCount || 0,
      paidTotal: payRow?.paidTotal || '0.00'
    };
  });

  const paymentMix = paymentMixAgg.map(row => ({
    method: row._id || 'Other',
    amount: row.amount || '0.00',
    count: row.count || 0
  }));

  const overdueReminders = overdueInvoices.map(inv => {
    const invDate = new Date(inv.date || inv.createdAt);
    const daysElapsed = Math.max(7, Math.floor((now.getTime() - invDate.getTime()) / (1000 * 60 * 60 * 24)));
    return {
      _id: inv._id,
      invoiceNumber: inv.invoiceNumber,
      verificationCode: inv.digitalSignature?.verificationCode || null,
      date: inv.date,
      createdAt: inv.createdAt,
      dueDate: inv.dueDate,
      daysElapsed,
      customerName: inv.customerSnapshot?.name || 'Walk-in / Counter Customer',
      customerPhone: inv.customerSnapshot?.phone || null,
      customerAddress: inv.customerSnapshot?.billingAddress || inv.customerSnapshot?.address || null,
      billingMode: inv.billingMode || inv.customerSnapshot?.billingMode || (inv.customerSnapshot?.gstin ? 'GST-Registered' : 'General'),
      status: inv.status,
      grandTotal: inv.summary?.grandTotal || '0.00',
      paidAmount: inv.paymentStatus?.paidAmount || '0.00',
      balanceDue: inv.paymentStatus?.balanceDue || '0.00'
    };
  });

  return serializeMonetary({
    kpis: {
      salesTotal: invoiceData.salesTotal || '0.00',
      invoiceCount: invoiceData.invoiceCount,
      paidTotal: paymentData.paidTotal || '0.00',
      outstandingAmount: invoiceData.outstandingAmount || '0.00',
      taxTotal: invoiceData.taxTotal || '0.00',
      lowStockCount,
      outOfStockCount,
      overdueRemindersCount: overdueStats[0]?.count || 0,
      overdueRemindersBalance: overdueStats[0]?.totalBalance || '0.00'
    },
    lifetimeStats: {
      salesTotal: lifeInvData.salesTotal || '0.00',
      invoiceCount: lifeInvData.invoiceCount || 0,
      paidTotal: lifePayData.paidTotal || '0.00',
      paymentCount: lifePayData.paymentCount || 0,
      outstandingAmount: lifeInvData.outstandingAmount || '0.00',
      taxTotal: lifeInvData.taxTotal || '0.00',
      monthlyPaymentCount: paymentData.paymentCount || 0,
      draftCount,
      customerCount,
      itemCount,
      settledCount
    },
    dailyTrend,
    monthlyTrend,
    paymentMix,
    lowStockItems,
    overdueReminders,
    recentInvoices,
    period: {
      year: currentYear,
      month: currentMonth,
      timeZone
    }
  });
};

module.exports = {
  getDashboardSummary
};
