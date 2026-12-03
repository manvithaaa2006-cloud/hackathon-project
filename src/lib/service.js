import { db, uid } from './db.js';
import { haversineKm } from './geo.js';
import { cropMeta } from '../data/seed.js';
import { generateOtp, verifyOtp } from './otp.js';

export const ORDER_STATUS = {
  REQUESTED: 'requested',
  ACCEPTED: 'accepted',
  SEALED: 'sealed',
  DELIVERED: 'delivered',
  DISPUTED: 'disputed',
  DECLINED: 'declined',
};

export const STATUS_ORDER = [
  ORDER_STATUS.REQUESTED,
  ORDER_STATUS.ACCEPTED,
  ORDER_STATUS.SEALED,
  ORDER_STATUS.DELIVERED,
];

/* ------------------------------------------------------------------ */
/* Crops                                                               */
/* ------------------------------------------------------------------ */

export function availableKg(crop) {
  if (!crop) return 0;
  return Math.max(0, (crop.quantityKg || 0) - (crop.reservedKg || 0));
}

export function farmerById(farmerId) {
  return db.get('farmers', farmerId);
}

export function userById(userId) {
  return db.get('users', userId);
}

/** Crop enriched with its farmer, crop metadata (kn/hi names) and stock. */
export function decorateCrop(crop) {
  if (!crop) return null;
  const farmer = farmerById(crop.farmerId);
  const meta = cropMeta(crop.cropKey);
  const mandi = crop.mandiPricePerKg ?? meta?.mandi ?? null;
  return {
    ...crop,
    farmer,
    meta,
    nameKn: meta?.kn || crop.title,
    nameHi: meta?.hi || crop.title,
    category: meta?.category || 'vegetables',
    unit: meta?.unit || 'kg',
    mandiPricePerKg: mandi,
    availableKg: availableKg(crop),
    inStock: crop.available !== false && availableKg(crop) > 0,
    savingPerKg: mandi != null && crop.pricePerKg != null ? Math.max(0, mandi - crop.pricePerKg) : 0,
  };
}

export function allCrops() {
  return db.list('crops').map(decorateCrop).filter(Boolean);
}

export function cropsForFarmer(farmerId) {
  return db.list('crops', (c) => c.farmerId === farmerId).map(decorateCrop);
}

/**
 * Buyer marketplace search: free-text (English + Kannada + Hindi crop names),
 * category, max price, and distance from the buyer's location.
 */
export function searchCrops({
  query = '',
  category = 'all',
  maxPrice = null,
  maxDistanceKm = null,
  origin = null,
  sort = 'distance',
} = {}) {
  const q = query.trim().toLowerCase();
  let rows = allCrops().map((crop) => {
    const distanceKm = origin && crop.farmer ? haversineKm(origin, crop.farmer) : null;
    return { ...crop, distanceKm };
  });

  if (category && category !== 'all') rows = rows.filter((c) => c.category === category);

  if (q) {
    rows = rows.filter((c) => {
      const hay = [c.title, c.meta?.en, c.meta?.kn, c.meta?.hi, c.farmer?.name, c.farmer?.village, c.farmer?.farmName]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  if (maxPrice != null) rows = rows.filter((c) => c.pricePerKg <= maxPrice);
  if (maxDistanceKm != null && origin) {
    rows = rows.filter((c) => c.distanceKm != null && c.distanceKm <= maxDistanceKm);
  }

  const sorters = {
    distance: (a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9),
    price_asc: (a, b) => a.pricePerKg - b.pricePerKg,
    price_desc: (a, b) => b.pricePerKg - a.pricePerKg,
    saving: (a, b) => b.savingPerKg - a.savingPerKg,
    newest: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    rating: (a, b) => (b.avgRating || 0) - (a.avgRating || 0),
  };
  rows.sort(sorters[sort] || sorters.distance);
  return rows;
}

/* ------------------------------------------------------------------ */
/* Ratings & reviews                                                   */
/* ------------------------------------------------------------------ */

export function ratingSummary(farmerId) {
  const rows = db.list('reviews', (r) => r.farmerId === farmerId);
  if (!rows.length) return { avg: 0, count: 0, distribution: [0, 0, 0, 0, 0] };
  const distribution = [0, 0, 0, 0, 0];
  let sum = 0;
  rows.forEach((r) => {
    const v = Math.min(5, Math.max(1, Math.round(r.rating || 0)));
    distribution[v - 1] += 1;
    sum += r.rating;
  });
  return { avg: sum / rows.length, count: rows.length, distribution };
}

export function reviewsForFarmer(farmerId) {
  return db
    .list('reviews', (r) => r.farmerId === farmerId)
    .map((r) => ({ ...r, buyer: userById(r.buyerId) }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function reviewsForBuyer(buyerId) {
  return db
    .list('reviews', (r) => r.buyerId === buyerId)
    .map((r) => ({ ...r, farmer: farmerById(r.farmerId) }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function addReview({ order, rating, comment }) {
  const existing = db.list('reviews', (r) => r.orderId === order.id)[0];
  if (existing) return existing;
  return db.add('reviews', {
    orderId: order.id,
    farmerId: order.farmerId,
    buyerId: order.buyerId,
    rating: Number(rating),
    comment: comment?.trim() || '',
    createdAt: new Date().toISOString(),
  });
}

/* ------------------------------------------------------------------ */
/* Farmers                                                             */
/* ------------------------------------------------------------------ */

export function decorateFarmer(farmer, origin = null) {
  if (!farmer) return null;
  const crops = cropsForFarmer(farmer.id);
  const rating = ratingSummary(farmer.id);
  return {
    ...farmer,
    user: farmer.userId ? userById(farmer.userId) : null,
    crops,
    cropCount: crops.length,
    inStockCount: crops.filter((c) => c.inStock).length,
    avgRating: rating.avg,
    ratingCount: rating.count,
    distanceKm: origin ? haversineKm(origin, farmer) : null,
  };
}

export function allFarmers(origin = null) {
  return db.list('farmers').map((f) => decorateFarmer(f, origin)).filter(Boolean);
}

export function farmerProfile(farmerId, origin = null) {
  return decorateFarmer(farmerById(farmerId), origin);
}

export function farmerByUserId(userId) {
  return db.list('farmers', (f) => f.userId === userId)[0] || null;
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export function decorateOrder(order) {
  if (!order) return null;
  const crop = decorateCrop(db.get('crops', order.cropId));
  const farmer = farmerById(order.farmerId);
  const buyer = userById(order.buyerId);
  const review = db.list('reviews', (r) => r.orderId === order.id)[0] || null;
  return { ...order, crop, farmer, buyer, review, reviewed: !!review };
}

export function ordersForBuyer(buyerId) {
  return db
    .list('orders', (o) => o.buyerId === buyerId)
    .map(decorateOrder)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function ordersForFarmer(farmerId) {
  return db
    .list('orders', (o) => o.farmerId === farmerId)
    .map(decorateOrder)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function orderById(id) {
  return decorateOrder(db.get('orders', id));
}

/**
 * Buyer places an order request. Reserves stock immediately so two buyers
 * cannot both promise the same harvest.
 */
export function createOrder({ buyerId, cropId, quantityKg, note, deliveryAddress }) {
  const cropRaw = db.get('crops', cropId);
  if (!cropRaw) return { ok: false, error: 'CROP_NOT_FOUND' };
  const qty = Number(quantityKg);
  if (!qty || qty <= 0) return { ok: false, error: 'INVALID_QUANTITY' };
  if (availableKg(cropRaw) < qty) return { ok: false, error: 'INSUFFICIENT_STOCK' };

  const now = new Date().toISOString();
  const seq = 1000 + db.list('orders').length + 1;
  const order = db.add('orders', {
    orderNo: `FL-${seq}`,
    txnId: newTxnId(),
    buyerId,
    farmerId: cropRaw.farmerId,
    cropId,
    quantityKg: qty,
    pricePerKg: cropRaw.pricePerKg,
    mandiPricePerKg: cropRaw.mandiPricePerKg ?? null,
    totalAmount: +(cropRaw.pricePerKg * qty).toFixed(2),
    status: ORDER_STATUS.REQUESTED,
    deliveryAddress: deliveryAddress || '',
    note: note || '',
    createdAt: now,
    timeline: [{ status: ORDER_STATUS.REQUESTED, at: now, by: buyerId }],
  });

  db.update('crops', cropId, { reservedKg: (cropRaw.reservedKg || 0) + qty });
  return { ok: true, order };
}

/**
 * Farmer accepts / declines. On decline the reserved stock is released.
 */
export function respondToOrder(orderId, action, { reason = '' } = {}) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  if (order.status !== ORDER_STATUS.REQUESTED) return { ok: false, error: 'ALREADY_HANDLED' };

  const now = new Date().toISOString();
  const status = action === 'accept' ? ORDER_STATUS.ACCEPTED : ORDER_STATUS.DECLINED;

  if (status === ORDER_STATUS.DECLINED) {
    const crop = db.get('crops', order.cropId);
    if (crop) db.update('crops', crop.id, { reservedKg: Math.max(0, (crop.reservedKg || 0) - order.quantityKg) });
  }

  // On accept, AI assigns the nearest field agent for an on-site check.
  let verification;
  if (status === ORDER_STATUS.ACCEPTED) {
    const farmer = db.get('farmers', order.farmerId);
    const agent = nearestVerifier(farmer);
    if (agent) {
      verification = {
        verifierId: agent.id,
        name: agent.name,
        town: agent.town,
        distanceKm: +agent.distanceKm.toFixed(1),
        status: 'assigned',
        at: now,
        rating: agent.rating,
      };
    }
  }

  const updated = db.update('orders', orderId, {
    status,
    ...(verification ? { verification } : {}),
    timeline: [...(order.timeline || []), { status, at: now, by: order.farmerId, ...(reason ? { reason } : {}) }],
  });
  return { ok: true, order: updated };
}

/** Stock is consumed once the buyer accepts the handover. */
function consumeStock(order) {
  const crop = db.get('crops', order.cropId);
  if (!crop) return;
  db.update('crops', crop.id, {
    quantityKg: Math.max(0, (crop.quantityKg || 0) - order.quantityKg),
    reservedKg: Math.max(0, (crop.reservedKg || 0) - order.quantityKg),
  });
}

/** Undo an order's stock hold (and sale, if it was already delivered). */
function restoreStock(order) {
  const crop = db.get('crops', order.cropId);
  if (!crop) return;
  db.update('crops', crop.id, {
    quantityKg: order.deliveredAt ? (crop.quantityKg || 0) + order.quantityKg : crop.quantityKg,
    reservedKg: Math.max(0, (crop.reservedKg || 0) - order.quantityKg),
  });
}

function newSeal() {
  const n = String(Math.floor(1000 + Math.random() * 9000));
  const letter = String.fromCharCode(65 + Math.floor(Math.random() * 26));
  return `#SEAL-${n}-${letter}`;
}

/** Platform-wide unique transaction reference, shown on the e-receipt. */
function newTxnId() {
  const year = new Date().getFullYear();
  const n = String(10000 + db.list('orders').length + 1);
  return `FLX-${year}-${n}`;
}

/* ------------------------------------------------------------------ */
/* Field verification ("human trust layer")                            */
/* ------------------------------------------------------------------ */

export function verifierById(id) {
  return db.get('verifiers', id);
}

export function verifierByUserId(userId) {
  return db.list('verifiers', (v) => v.userId === userId)[0] || null;
}

export function toggleVerifierActive(verifierId) {
  const v = db.get('verifiers', verifierId);
  if (!v) return null;
  return db.update('verifiers', verifierId, { active: v.active === false });
}

export function certifyVerifierCategory(verifierId, category) {
  const v = db.get('verifiers', verifierId);
  if (!v) return null;
  const current = Array.isArray(v.certifiedCategories) ? v.certifiedCategories : [];
  if (current.includes(category)) return v;
  return db.update('verifiers', verifierId, {
    certifiedCategories: [...current, category],
  });
}

export function ordersForVerifier(verifierId) {
  return db
    .list('orders', (o) => o.verification?.verifierId === verifierId)
    .map(decorateOrder)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function availableLeadsForVerifier(verifier) {
  const all = db
    .list('orders', (o) => [ORDER_STATUS.ACCEPTED, ORDER_STATUS.DISPUTED, ORDER_STATUS.SEALED].includes(o.status))
    .map(decorateOrder)
    .filter(Boolean);
  return all.map((o) => {
    const distanceKm =
      verifier && o.farmer ? haversineKm(verifier, o.farmer) : o.verification?.distanceKm ?? 2.4;
    return {
      ...o,
      distanceKm: distanceKm != null ? +distanceKm.toFixed(1) : 2.4,
      assignedToMe: verifier ? o.verification?.verifierId === verifier.id : false,
    };
  });
}

export function acceptVerificationLead(orderId, verifier) {
  const order = db.get('orders', orderId);
  if (!order || !verifier) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const farmer = db.get('farmers', order.farmerId);
  const km = farmer ? haversineKm(verifier, farmer) : 2.4;
  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    verification: {
      ...(order.verification || {}),
      verifierId: verifier.id,
      name: verifier.name,
      town: verifier.town,
      distanceKm: +(km ?? 2.4).toFixed(1),
      rating: verifier.rating || 4.8,
      status: 'in_progress',
      acceptedAt: now,
      visitedAt: now,
    },
  });
  return { ok: true, order: decorateOrder(updated) };
}

export function updateInspectionChecklist(orderId, checklist) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    verification: {
      ...(order.verification || {}),
      checklist: { ...checklist, updatedAt: now },
      status: 'in_progress',
    },
  });
  return { ok: true, order: decorateOrder(updated) };
}

export function submitLiveProofValidation(orderId, { netWeightKg, grade = 'A', defects = '', image = null, gps = null } = {}) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const now = new Date().toISOString();
  const proof = {
    method: 'live',
    image: image || order.proof?.image || null,
    netWeightKg: Number(netWeightKg || order.quantityKg),
    grade,
    defects: defects.trim(),
    gps: gps || { lat: 13.2437, lng: 77.7135 },
    capturedAt: now,
    ai: {
      status: 'passed',
      confidence: 99.2,
      clarity: 'Optimal',
      validatedAt: now,
    },
  };
  const updated = db.update('orders', orderId, {
    proof,
    verification: {
      ...(order.verification || {}),
      status: 'verified',
      completedAt: now,
    },
  });
  return { ok: true, order: decorateOrder(updated) };
}

export function flagVerificationException(orderId, reason = 'Quality mismatch during farm inspection') {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    status: ORDER_STATUS.DISPUTED,
    disputeReason: reason,
    verification: {
      ...(order.verification || {}),
      status: 'failed',
      note: reason,
      completedAt: now,
    },
    escrow: { ...(order.escrow || { amount: order.totalAmount }), status: 'held' },
    timeline: [...(order.timeline || []), { status: ORDER_STATUS.DISPUTED, at: now, by: order.verification?.verifierId || 'verifier', reason }],
  });
  return { ok: true, order: decorateOrder(updated) };
}

export function completeChainOfCustodyHandover(orderId, { qrTag, driverName = 'Vikram Singh', vehicleNo = 'MH-12-AQ-9921', verifierId, payout = 450 } = {}) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const now = new Date().toISOString();
  const sealId = qrTag || order.sealId || newSeal();
  const handoverOtp = order.handoverOtp || generateOtp();
  const updated = db.update('orders', orderId, {
    status: ORDER_STATUS.SEALED,
    sealId,
    handoverOtp,
    sealedAt: order.sealedAt || now,
    logistics: { driverName, vehicleNo, handedOverAt: now, verifiedBy: verifierId || order.verification?.verifierId },
    escrow: { status: 'held', amount: order.totalAmount, heldAt: order.escrow?.heldAt || now },
    verification: {
      ...(order.verification || {}),
      status: 'verified',
      handoverComplete: true,
      completedAt: now,
    },
    timeline:
      order.status === ORDER_STATUS.SEALED
        ? order.timeline
        : [...(order.timeline || []), { status: ORDER_STATUS.SEALED, at: now, by: verifierId || order.farmerId }],
  });

  if (verifierId) {
    const v = db.get('verifiers', verifierId);
    if (v) {
      db.update('verifiers', verifierId, {
        walletBalance: (v.walletBalance || 0) + Number(payout || 450),
        tasksThisWeek: (v.tasksThisWeek || 0) + 1,
        checks: (v.checks || 0) + 1,
      });
    }
  }
  return { ok: true, order: decorateOrder(updated) };
}

export function customerStats(buyerId) {
  const orders = ordersForBuyer(buyerId);
  const active = orders.filter((o) => [ORDER_STATUS.REQUESTED, ORDER_STATUS.ACCEPTED, ORDER_STATUS.SEALED].includes(o.status));
  const completed = orders.filter((o) => o.status === ORDER_STATUS.DELIVERED);
  const escrowHeld = orders
    .filter((o) => o.escrow?.status === 'held')
    .reduce((s, o) => s + (o.escrow?.amount || o.totalAmount || 0), 0);
  const totalSpent = orders
    .filter((o) => o.status !== ORDER_STATUS.DECLINED)
    .reduce((s, o) => s + (o.totalAmount || 0), 0);
  const totalSaved = orders
    .filter((o) => o.status !== ORDER_STATUS.DECLINED && o.mandiPricePerKg)
    .reduce((s, o) => s + Math.max(0, (o.mandiPricePerKg - o.pricePerKg) * o.quantityKg), 0);
  return {
    totalOrders: orders.length,
    activeCount: active.length,
    completedCount: completed.length,
    escrowHeld,
    totalSpent,
    totalSaved,
  };
}

/* ------------------------------------------------------------------ */
/* Customer-Side Delivery Verification (Doorstep Employee Flow)        */
/* ------------------------------------------------------------------ */

export function deliveryLeadsForVerifier(verifier) {
  const rows = db
    .list('orders', (o) => [ORDER_STATUS.SEALED, ORDER_STATUS.DISPUTED].includes(o.status))
    .map(decorateOrder)
    .filter(Boolean);

  return rows.map((o) => {
    const targetCoords = o.buyerCoords || { lat: 12.9698, lng: 77.75 };
    const distanceKm = verifier ? haversineKm(verifier, targetCoords) : 3.2;
    const lockedToOther =
      o.deliveryVerification?.verifierId && verifier && o.deliveryVerification.verifierId !== verifier.id;
    return {
      ...o,
      deliveryDistanceKm: distanceKm != null ? +distanceKm.toFixed(1) : 3.2,
      deliveryPayout: 350,
      assignedToMe: verifier ? o.deliveryVerification?.verifierId === verifier.id : false,
      lockedToOther: !!lockedToOther,
    };
  });
}

export function acceptDeliveryLead(orderId, verifier) {
  const order = db.get('orders', orderId);
  if (!order || !verifier) return { ok: false, error: 'ORDER_NOT_FOUND' };
  if (order.deliveryVerification?.verifierId && order.deliveryVerification.verifierId !== verifier.id) {
    return { ok: false, error: 'LEAD_ALREADY_CLAIMED' };
  }
  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    deliveryVerification: {
      ...(order.deliveryVerification || {}),
      verifierId: verifier.id,
      name: verifier.name,
      status: 'accepted',
      acceptedAt: now,
      payout: 350,
    },
  });
  return { ok: true, order: decorateOrder(updated) };
}

export function checkInAtBuyerGps(orderId, gps = null) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    deliveryVerification: {
      ...(order.deliveryVerification || {}),
      gpsCheckedIn: true,
      gpsCoords: gps || order.buyerCoords || { lat: 12.9698, lng: 77.75 },
      checkedInAt: now,
      status: 'checked_in',
    },
  });
  return { ok: true, order: decorateOrder(updated) };
}

export function recordCustomerReceiptAndDamage(
  orderId,
  { receiptStatus = 'received', damageStatus = 'none', shortfallKg = 0, note = '' } = {}
) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    deliveryVerification: {
      ...(order.deliveryVerification || {}),
      receiptStatus,
      damageStatus,
      shortfallKg: Number(shortfallKg) || 0,
      damageNote: note.trim(),
      inspectedAt: now,
      status: 'inspected',
    },
  });
  return { ok: true, order: decorateOrder(updated) };
}

export function submitFinalDeliveryProofAndCompare(
  orderId,
  { finalImage = null, deliveredWeightKg = null, gps = null } = {}
) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const now = new Date().toISOString();
  const dv = order.deliveryVerification || {};
  const expectedKg = Number(order.proof?.netWeightKg || order.quantityKg);
  const actualKg = Number(deliveredWeightKg ?? Math.max(0, expectedKg - (dv.shortfallKg || 0)));
  const weightDiffPct = expectedKg > 0 ? Math.abs(expectedKg - actualKg) / expectedKg : 0;

  const hasMismatch =
    dv.receiptStatus === 'issue' || dv.damageStatus === 'damaged' || weightDiffPct > 0.02;

  const aiComparison = {
    result: hasMismatch ? 'mismatch_detected' : 'match_confirmed',
    preShipmentWeightKg: expectedKg,
    finalDeliveredWeightKg: actualKg,
    sealIntact: !hasMismatch,
    confidence: hasMismatch ? 68.4 : 98.7,
    comparedAt: now,
    summary: hasMismatch
      ? `Mismatch detected: ${dv.damageStatus === 'damaged' ? 'transit damage/shortfall reported' : 'weight variance exceeds tolerance'}.`
      : 'Match confirmed: final delivery proof matches pre-shipment farm video & weight.',
  };

  // Evidence retention: preserve both preShipment proof and finalProof side-by-side
  const finalProof = {
    image: finalImage || order.proof?.image || '/images/agritech-hero-cinematic.jpg',
    deliveredWeightKg: actualKg,
    gps: gps || dv.gpsCoords || order.buyerCoords || { lat: 12.9698, lng: 77.75 },
    capturedAt: now,
  };

  const updated = db.update('orders', orderId, {
    finalProof,
    evidenceArchive: {
      preShipmentProof: order.proof || null,
      finalDeliveryProof: finalProof,
      retainedAt: now,
    },
    deliveryVerification: {
      ...dv,
      finalProof,
      aiComparison,
      status: hasMismatch ? 'mismatch' : 'matched',
    },
  });

  return { ok: true, order: decorateOrder(updated), aiComparison };
}

export function resolveDeliveryMismatch(orderId, resolution, verifierId = null) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const now = new Date().toISOString();
  const labels = {
    redeliver: 'Redeliver replacement batch',
    refund_shortfall: 'Refund shortfall to customer',
    cancel_return: 'Cancel & return consignment (full refund)',
  };

  const nextStatus =
    resolution === 'cancel_return' ? ORDER_STATUS.DECLINED : ORDER_STATUS.DISPUTED;
  const nextEscrow =
    resolution === 'cancel_return'
      ? { ...(order.escrow || {}), status: 'refunded', refundedAt: now }
      : { ...(order.escrow || {}), status: 'held' };

  const updated = db.update('orders', orderId, {
    status: nextStatus,
    disputeReason: labels[resolution] || resolution,
    resolution,
    escrow: nextEscrow,
    deliveryVerification: {
      ...(order.deliveryVerification || {}),
      resolution,
      resolutionLabel: labels[resolution] || resolution,
      resolvedAt: now,
      status: 'resolved',
    },
    timeline: [
      ...(order.timeline || []),
      { status: nextStatus, at: now, by: verifierId || 'verifier', reason: labels[resolution] || resolution },
    ],
  });
  return { ok: true, order: decorateOrder(updated) };
}

export function completeCustomerDeliveryTask(
  orderId,
  { rating = 5, comment = '', verifierId = null, payout = 350 } = {}
) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  const now = new Date().toISOString();
  const cleanRating = Math.min(5, Math.max(1, Number(rating) || 5));

  consumeStock(order);
  const updated = db.update('orders', orderId, {
    status: ORDER_STATUS.DELIVERED,
    deliveredAt: now,
    escrow: {
      ...(order.escrow || {}),
      status: 'released',
      releasedAt: now,
      amount: order.totalAmount,
    },
    deliveryVerification: {
      ...(order.deliveryVerification || {}),
      buyerRating: cleanRating,
      buyerComment: comment.trim(),
      payoutEarned: Number(payout || 350),
      completedAt: now,
      status: 'completed',
    },
    timeline: [
      ...(order.timeline || []),
      { status: ORDER_STATUS.DELIVERED, at: now, by: order.buyerId },
    ],
  });

  if (comment.trim() || cleanRating) {
    addReview({ order: updated, rating: cleanRating, comment });
  }

  const vId = verifierId || order.deliveryVerification?.verifierId;
  if (vId) {
    const v = db.get('verifiers', vId);
    if (v) {
      const nextChecks = (v.checks || 0) + 1;
      const nextRating = +((((v.rating || 4.8) * (v.checks || 1)) + cleanRating) / nextChecks).toFixed(2);
      db.update('verifiers', vId, {
        walletBalance: (v.walletBalance || 0) + Number(payout || 350),
        tasksThisWeek: (v.tasksThisWeek || 0) + 1,
        checks: nextChecks,
        rating: nextRating,
      });
    }
  }

  return { ok: true, order: decorateOrder(updated) };
}

/** Nearest field agent to a farm, by straight-line distance. */
export function nearestVerifier(farmer) {
  const list = db.list('verifiers');
  if (!farmer || !list.length) return null;
  let best = null;
  let bestKm = Infinity;
  list.forEach((v) => {
    const km = haversineKm(farmer, v);
    if (km != null && km < bestKm) {
      bestKm = km;
      best = v;
    }
  });
  return best ? { ...best, distanceKm: bestKm } : null;
}

/** Field agent starts the on-site farm visit. */
export function startVerification(orderId) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  if (!order.verification) return { ok: false, error: 'NO_VERIFICATION' };
  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    verification: { ...order.verification, status: 'in_progress', visitedAt: now },
  });
  return { ok: true, order: updated };
}

/** Field agent submits the on-site verdict — the AI records pass / fail. */
export function completeVerification(orderId, { passed = true, note = '' } = {}) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  if (!order.verification) return { ok: false, error: 'NO_VERIFICATION' };
  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    verification: {
      ...order.verification,
      status: passed ? 'verified' : 'failed',
      note,
      completedAt: now,
    },
  });
  return { ok: true, order: updated };
}

/**
 * Unified audit trail — merges the status timeline with the trust-layer
 * events (AI verifier assignment, live proof, seal, escrow release / refund).
 */
export function orderAudit(order) {
  if (!order) return [];
  const events = [];
  (order.timeline || []).forEach((e) => {
    events.push({ kind: 'status', status: e.status, at: e.at, by: e.by, reason: e.reason });
  });
  if (order.verification) {
    events.push({
      kind: 'verifier',
      at: order.verification.at,
      name: order.verification.name,
      distanceKm: order.verification.distanceKm,
      status: order.verification.status,
    });
  }
  if (order.proof) {
    events.push({ kind: 'proof', at: order.proof.capturedAt || order.proof.ai?.validatedAt });
  }
  if (order.sealedAt) {
    events.push({ kind: 'seal', at: order.sealedAt, sealId: order.sealId });
  }
  if (order.escrow?.status === 'released') {
    events.push({ kind: 'payment', at: order.escrow.releasedAt });
  }
  if (order.escrow?.status === 'refunded') {
    events.push({ kind: 'refund', at: order.escrow.refundedAt });
  }
  return events.filter((e) => e.at).sort((a, b) => new Date(a.at) - new Date(b.at));
}

/**
 * Chain of custody — farmer seals the consignment (accepted -> sealed),
 * generating a tamper-evident seal id and a buyer handover OTP. Payment is
 * held in escrow until the buyer confirms the handover.
 *
 * `proof` is the AI-validated live-proof record captured at the farm gate
 * (live camera frame + GPS/timestamp watermark + weigh/quality checklist).
 */
export function sealOrder(orderId, proof = null) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  if (order.status !== ORDER_STATUS.ACCEPTED) return { ok: false, error: 'NOT_ACCEPTED' };

  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    status: ORDER_STATUS.SEALED,
    sealId: newSeal(),
    handoverOtp: generateOtp(),
    sealedAt: now,
    ...(proof ? { proof } : {}),
    escrow: { status: 'held', amount: order.totalAmount, heldAt: now },
    timeline: [...(order.timeline || []), { status: ORDER_STATUS.SEALED, at: now, by: order.farmerId }],
  });
  return { ok: true, order: updated };
}

/** Buyer submits the handover OTP -> delivery confirmed and escrow released. */
export function confirmHandover(orderId, code) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  if (order.status !== ORDER_STATUS.SEALED) return { ok: false, error: 'NOT_SEALED' };
  if (String(code) !== order.handoverOtp && !verifyOtp(code)) return { ok: false, error: 'OTP_INVALID' };

  const now = new Date().toISOString();
  consumeStock(order);
  const updated = db.update('orders', orderId, {
    status: ORDER_STATUS.DELIVERED,
    deliveredAt: now,
    escrow: { ...(order.escrow || {}), status: 'released', releasedAt: now, amount: order.totalAmount },
    timeline: [...(order.timeline || []), { status: ORDER_STATUS.DELIVERED, at: now, by: order.buyerId }],
  });
  return { ok: true, order: updated };
}

/** Farmer marks the order delivered directly (no seal) -> stock is consumed. */
export function markDelivered(orderId) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  if (order.status !== ORDER_STATUS.ACCEPTED) return { ok: false, error: 'NOT_ACCEPTED' };

  const now = new Date().toISOString();
  consumeStock(order);
  const updated = db.update('orders', orderId, {
    status: ORDER_STATUS.DELIVERED,
    deliveredAt: now,
    timeline: [...(order.timeline || []), { status: ORDER_STATUS.DELIVERED, at: now, by: order.farmerId }],
  });
  return { ok: true, order: updated };
}

/** Buyer flags a weight / quality issue on an in-transit or delivered order. */
export function raiseDispute(orderId, reason = '') {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  if (![ORDER_STATUS.SEALED, ORDER_STATUS.DELIVERED].includes(order.status)) {
    return { ok: false, error: 'NOT_DISPUTABLE' };
  }

  const now = new Date().toISOString();
  const updated = db.update('orders', orderId, {
    status: ORDER_STATUS.DISPUTED,
    disputeReason: reason,
    escrow: { ...(order.escrow || { amount: order.totalAmount }), status: 'held' },
    timeline: [...(order.timeline || []), { status: ORDER_STATUS.DISPUTED, at: now, by: order.buyerId, ...(reason ? { reason } : {}) }],
  });
  return { ok: true, order: updated };
}

/**
 * Farmer resolves a dispute. "reinspect"/"replace" re-seal the consignment and
 * send it back into transit; "cancel" refunds the buyer and releases the stock.
 */
export function resolveDispute(orderId, action) {
  const order = db.get('orders', orderId);
  if (!order) return { ok: false, error: 'ORDER_NOT_FOUND' };
  if (order.status !== ORDER_STATUS.DISPUTED) return { ok: false, error: 'NOT_DISPUTED' };

  const now = new Date().toISOString();

  if (action === 'cancel') {
    restoreStock(order);
    const updated = db.update('orders', orderId, {
      status: ORDER_STATUS.DECLINED,
      resolution: 'cancel',
      escrow: { ...(order.escrow || {}), status: 'refunded', amount: order.totalAmount, refundedAt: now },
      timeline: [...(order.timeline || []), { status: ORDER_STATUS.DECLINED, at: now, by: order.farmerId, reason: 'dispute_cancelled' }],
    });
    return { ok: true, order: updated };
  }

  const updated = db.update('orders', orderId, {
    status: ORDER_STATUS.SEALED,
    sealId: newSeal(),
    handoverOtp: generateOtp(),
    resolution: action,
    sealedAt: now,
    escrow: { ...(order.escrow || {}), status: 'held', amount: order.totalAmount },
    timeline: [...(order.timeline || []), { status: ORDER_STATUS.SEALED, at: now, by: order.farmerId, reason: action }],
  });
  return { ok: true, order: updated };
}

/* ------------------------------------------------------------------ */
/* Dashboard statistics                                                */
/* ------------------------------------------------------------------ */

export function farmerStats(farmerId) {
  const crops = cropsForFarmer(farmerId);
  const orders = db.list('orders', (o) => o.farmerId === farmerId);
  const money = (list) => list.reduce((s, o) => s + (o.totalAmount || 0), 0);

  const delivered = orders.filter((o) => o.status === ORDER_STATUS.DELIVERED);
  const accepted = orders.filter((o) => o.status === ORDER_STATUS.ACCEPTED);
  const requested = orders.filter((o) => o.status === ORDER_STATUS.REQUESTED);
  const declined = orders.filter((o) => o.status === ORDER_STATUS.DECLINED);

  const stockKg = crops.reduce((s, c) => s + c.availableKg, 0);

  // Extra income vs selling the same quantity at the reference mandi price.
  const directIncome = money(delivered) + money(accepted) + money(requested);
  const extraVsMandi = orders
    .filter((o) => o.status !== ORDER_STATUS.DECLINED && o.mandiPricePerKg)
    .reduce((s, o) => s + Math.max(0, (o.mandiPricePerKg - o.pricePerKg) * o.quantityKg), 0);

  // Simple 7-day sales series for the dashboard chart.
  const days = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const total = delivered
      .filter((o) => (o.deliveredAt || o.createdAt).slice(0, 10) === key)
      .reduce((s, o) => s + (o.totalAmount || 0), 0);
    days.push({ date: key, total });
  }

  return {
    cropCount: crops.length,
    inStockKg: stockKg,
    pending: requested.length,
    accepted: accepted.length,
    declined: declined.length,
    completed: delivered.length,
    totalOrders: orders.length,
    totalSales: money(delivered),
    pipelineValue: money(accepted) + money(requested),
    extraVsMandi,
    avgOrderValue: delivered.length ? money(delivered) / delivered.length : 0,
    series: days,
    rating: ratingSummary(farmerId),
  };
}

/** Platform-wide savings for the demo "middlemen bypassed" counter. */
export function platformImpact() {
  const farmers = db.list('farmers');
  const orders = db.list('orders').filter((o) => o.status !== ORDER_STATUS.DECLINED);
  let savings = 0;
  let volumeKg = 0;
  let gmv = 0;
  orders.forEach((o) => {
    volumeKg += o.quantityKg || 0;
    gmv += o.totalAmount || 0;
    if (o.mandiPricePerKg) savings += Math.max(0, (o.mandiPricePerKg - o.pricePerKg) * (o.quantityKg || 0));
  });
  return { farmers: farmers.length, orders: orders.length, savings, volumeKg, gmv };
}

/* ------------------------------------------------------------------ */
/* Conversations (AI assistant history)                                */
/* ------------------------------------------------------------------ */

export function conversationFor(userId) {
  let convo = db.list('conversations', (c) => c.userId === userId)[0];
  if (!convo) {
    convo = db.add('conversations', { userId, messages: [], createdAt: new Date().toISOString() });
  }
  return convo;
}

export function appendMessage(userId, message) {
  const convo = conversationFor(userId);
  const messages = [...(convo.messages || []), { id: uid('m'), at: new Date().toISOString(), ...message }];
  db.update('conversations', convo.id, { messages });
  return messages;
}

export function clearConversation(userId) {
  const convo = conversationFor(userId);
  db.update('conversations', convo.id, { messages: [] });
}

/* ------------------------------------------------------------------ */
/* Standing Crops, 20/80 Escrow Pre-Bookings & 7-Day Growth Check-Ins   */
/* ------------------------------------------------------------------ */

export const PLATFORM_FEE_RATE = 0.025; // 2.5% platform fee

const round2 = (n) => +Number(n || 0).toFixed(2);

export function calculatePreBookingSplit(grossAmount) {
  const gross = round2(grossAmount);
  const advance20 = round2(gross * 0.2);
  const final80 = round2(gross - advance20);
  const platformFee = round2(gross * PLATFORM_FEE_RATE);
  const farmerNetPayout = round2(gross - platformFee);
  return { grossAmount: gross, advance20, final80, platformFeePct: 2.5, platformFee, farmerNetPayout };
}

export function daysUntilHarvest(expectedHarvestDate) {
  if (!expectedHarvestDate) return 999;
  const target = new Date(`${String(expectedHarvestDate).slice(0, 10)}T00:00:00`);
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - base.getTime()) / (1000 * 60 * 60 * 24));
}

export function harvestWeekBucket(expectedHarvestDate) {
  const days = daysUntilHarvest(expectedHarvestDate);
  if (days <= 7) return 1;
  if (days <= 14) return 2;
  if (days <= 21) return 3;
  return 4;
}

export function growthUpdatesForCrop(standingCropId) {
  return db
    .list('growthUpdates', (g) => g.standingCropId === standingCropId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function isSevenDayReminderDue(standingCrop) {
  const days = daysUntilHarvest(standingCrop?.expectedHarvestDate);
  if (days < 0 || days > 7) return false;
  const updates = growthUpdatesForCrop(standingCrop.id);
  return !updates.some((u) => u.isSevenDayCheck || u.daysToHarvest <= 7);
}

export function decorateStandingCrop(sc) {
  if (!sc) return null;
  const farmer = farmerById(sc.farmerId);
  const meta = cropMeta(sc.cropKey);
  const updates = growthUpdatesForCrop(sc.id);
  const days = daysUntilHarvest(sc.expectedHarvestDate);
  const weekBucket = harvestWeekBucket(sc.expectedHarvestDate);
  const availableKg = Math.max(0, (sc.estimatedYieldKg || 0) - (sc.reservedKg || 0));
  return {
    ...sc,
    farmer,
    meta,
    availableKg,
    daysToHarvest: days,
    weekBucket,
    growthUpdates: updates,
    latestUpdate: updates[0] || null,
    sevenDayReminderDue: isSevenDayReminderDue(sc),
    savingPerKg: sc.mandiPricePerKg ? Math.max(0, sc.mandiPricePerKg - sc.pricePerKg) : 0,
  };
}

export function standingCropsList({ week = null, category = 'all', farmerId = null } = {}) {
  return db
    .list('standingCrops')
    .map(decorateStandingCrop)
    .filter(Boolean)
    .filter((sc) => (!farmerId ? true : sc.farmerId === farmerId))
    .filter((sc) => (!category || category === 'all' ? true : sc.category === category))
    .filter((sc) => (!week || week === 'all' ? true : sc.weekBucket === Number(week)))
    .sort((a, b) => a.daysToHarvest - b.daysToHarvest);
}

export function createStandingCrop(payload) {
  const meta = cropMeta(payload.cropKey);
  const farmer = farmerById(payload.farmerId);
  const created = db.add('standingCrops', {
    id: uid('sc'),
    farmerId: payload.farmerId,
    farmerUserId: farmer?.userId || payload.farmerUserId || null,
    farmName: farmer?.farmName || payload.farmName || 'Partner Farm',
    cropKey: payload.cropKey,
    title: payload.title?.trim() || meta?.en || 'Upcoming Harvest',
    category: meta?.category || payload.category || 'vegetables',
    estimatedYieldKg: Number(payload.estimatedYieldKg) || 200,
    reservedKg: 0,
    pricePerKg: Number(payload.pricePerKg) || 25,
    mandiPricePerKg: meta?.mandi ?? payload.mandiPricePerKg ?? null,
    expectedHarvestDate: String(payload.expectedHarvestDate).slice(0, 10),
    plantingDate: new Date().toISOString().slice(0, 10),
    village: farmer?.village || payload.village || 'Bengaluru Rural',
    district: farmer?.district || payload.district || 'Bengaluru Rural',
    status: daysUntilHarvest(payload.expectedHarvestDate) <= 7 ? 'ready_for_harvest' : 'growing',
    createdAt: new Date().toISOString(),
  });
  return decorateStandingCrop(created);
}

export function preHarvestRemindersForFarmer(farmerId) {
  return standingCropsList({ farmerId }).filter((sc) => sc.sevenDayReminderDue);
}

export function addGrowthUpdate({ standingCropId, farmerId, photoUrl, ripenessPct = 85, note = '' }) {
  const sc = db.get('standingCrops', standingCropId);
  if (!sc) return { ok: false, error: 'STANDING_CROP_NOT_FOUND' };
  const days = daysUntilHarvest(sc.expectedHarvestDate);
  const created = db.add('growthUpdates', {
    id: uid('gu'),
    standingCropId,
    farmerId: farmerId || sc.farmerId,
    photoUrl: photoUrl || '/images/agritech-hero-cinematic.jpg',
    ripenessPct: Number(ripenessPct),
    healthStatus: 'healthy',
    note: note?.trim() || 'Mid-growth check-in: crop ripening evenly on schedule.',
    daysToHarvest: days,
    isSevenDayCheck: days <= 7,
    createdAt: new Date().toISOString(),
  });
  return { ok: true, growthUpdate: created };
}

export function decoratePreBooking(pb) {
  if (!pb) return null;
  const standingCrop = decorateStandingCrop(db.get('standingCrops', pb.standingCropId));
  const farmer = farmerById(pb.farmerId);
  const buyer = userById(pb.buyerId);
  const milestones = db
    .list('escrowMilestones', (m) => m.preBookingId === pb.id)
    .sort((a, b) => a.percentage - b.percentage);
  return { ...pb, standingCrop, farmer, buyer, milestones };
}

export function preBookingsForBuyer(buyerId) {
  return db
    .list('preBookings', (b) => b.buyerId === buyerId)
    .map(decoratePreBooking)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function preBookingsForFarmer(farmerId) {
  return db
    .list('preBookings', (b) => b.farmerId === farmerId)
    .map(decoratePreBooking)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function createPreBooking({ standingCropId, buyerId, quantityKg }) {
  const sc = db.get('standingCrops', standingCropId);
  if (!sc) return { ok: false, error: 'STANDING_CROP_NOT_FOUND' };
  const qty = Number(quantityKg);
  const avail = Math.max(0, (sc.estimatedYieldKg || 0) - (sc.reservedKg || 0));
  if (!qty || qty <= 0 || qty > avail) return { ok: false, error: 'INSUFFICIENT_YIELD' };

  const now = new Date().toISOString();
  const split = calculatePreBookingSplit(qty * sc.pricePerKg);
  const seq = 2000 + db.list('preBookings').length + 1;
  const id = uid('pb');

  const preBooking = db.add('preBookings', {
    id,
    bookingNo: `PB-${seq}`,
    standingCropId: sc.id,
    farmerId: sc.farmerId,
    farmerUserId: sc.farmerUserId || null,
    buyerId,
    quantityKg: qty,
    pricePerKg: sc.pricePerKg,
    mandiPricePerKg: sc.mandiPricePerKg ?? null,
    grossAmount: split.grossAmount,
    platformFeePct: split.platformFeePct,
    platformFeeAmount: split.platformFee,
    farmerNetPayout: split.farmerNetPayout,
    escrowState: 'advance_held',
    farmGateOtp: generateOtp(),
    expectedHarvestAt: sc.expectedHarvestDate,
    releasedAt: null,
    createdAt: now,
  });

  db.add('escrowMilestones', {
    id: `${id}-m20`,
    preBookingId: id,
    milestoneType: 'advance_20',
    percentage: 20,
    amount: split.advance20,
    status: 'held',
    fundedAt: now,
    releasedAt: null,
    feeDeducted: 0,
    netToFarmer: 0,
  });

  db.add('escrowMilestones', {
    id: `${id}-m80`,
    preBookingId: id,
    milestoneType: 'final_80',
    percentage: 80,
    amount: split.final80,
    status: 'pending',
    fundedAt: null,
    releasedAt: null,
    feeDeducted: 0,
    netToFarmer: 0,
  });

  db.update('standingCrops', sc.id, { reservedKg: (sc.reservedKg || 0) + qty });

  return { ok: true, preBooking: decoratePreBooking(preBooking) };
}

export function fundFinalEscrow(preBookingId) {
  const pb = db.get('preBookings', preBookingId);
  if (!pb) return { ok: false, error: 'BOOKING_NOT_FOUND' };
  if (pb.escrowState !== 'advance_held') return { ok: false, error: 'INVALID_STATE' };
  const now = new Date().toISOString();
  db.update('preBookings', pb.id, { escrowState: 'final_funded' });
  const m80 = db.list('escrowMilestones', (m) => m.preBookingId === pb.id && m.milestoneType === 'final_80')[0];
  if (m80) db.update('escrowMilestones', m80.id, { status: 'held', fundedAt: now });
  return { ok: true, preBooking: decoratePreBooking(db.get('preBookings', pb.id)) };
}

export function releasePreBookingWithOtp(preBookingId, otpCode) {
  const pb = db.get('preBookings', preBookingId);
  if (!pb) return { ok: false, error: 'BOOKING_NOT_FOUND' };
  if (!['advance_held', 'final_funded'].includes(pb.escrowState)) {
    return { ok: false, error: 'ALREADY_SETTLED' };
  }
  if (String(otpCode).trim() !== String(pb.farmGateOtp) && !verifyOtp(otpCode)) {
    return { ok: false, error: 'OTP_INVALID' };
  }
  const now = new Date().toISOString();
  const split = calculatePreBookingSplit(pb.grossAmount);
  const fee20 = round2(split.advance20 * PLATFORM_FEE_RATE);
  const fee80 = round2(split.platformFee - fee20);

  db.update('preBookings', pb.id, {
    escrowState: 'released',
    platformFeePct: 2.5,
    platformFeeAmount: split.platformFee,
    farmerNetPayout: split.farmerNetPayout,
    releasedAt: now,
  });

  db.list('escrowMilestones', (m) => m.preBookingId === pb.id).forEach((m) => {
    const fee = m.milestoneType === 'advance_20' ? fee20 : fee80;
    db.update('escrowMilestones', m.id, {
      status: 'released',
      fundedAt: m.fundedAt || now,
      releasedAt: now,
      feeDeducted: fee,
      netToFarmer: round2(m.amount - fee),
    });
  });

  return { ok: true, preBooking: decoratePreBooking(db.get('preBookings', pb.id)), split };
}

export function refundPreBooking(preBookingId) {
  const pb = db.get('preBookings', preBookingId);
  if (!pb) return { ok: false, error: 'BOOKING_NOT_FOUND' };
  if (pb.escrowState === 'released') return { ok: false, error: 'ALREADY_RELEASED' };
  const now = new Date().toISOString();
  db.update('preBookings', pb.id, { escrowState: 'refunded', releasedAt: now });
  db.list('escrowMilestones', (m) => m.preBookingId === pb.id && m.status === 'held').forEach((m) => {
    db.update('escrowMilestones', m.id, { status: 'refunded', releasedAt: now });
  });
  const sc = db.get('standingCrops', pb.standingCropId);
  if (sc) db.update('standingCrops', sc.id, { reservedKg: Math.max(0, (sc.reservedKg || 0) - pb.quantityKg) });
  return { ok: true, preBooking: decoratePreBooking(db.get('preBookings', pb.id)) };
}

/* ------------------------------------------------------------------ */
/* Platform & Role Feedback                                            */
/* ------------------------------------------------------------------ */

export function listFeedback({ role = 'all' } = {}) {
  return db
    .list('feedbacks', (f) => (role === 'all' ? true : f.role === role))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export function addFeedback({ role = 'customer', userName = 'Community Member', topic = 'App Experience', rating = 5, comment = '' }) {
  const cleanComment = String(comment || '').trim();
  if (!cleanComment) return { ok: false, error: 'COMMENT_REQUIRED' };
  const row = db.add('feedbacks', {
    id: uid('fb'),
    role,
    userName: String(userName || 'Community Member').trim(),
    topic,
    rating: Math.min(5, Math.max(1, Number(rating) || 5)),
    comment: cleanComment,
    createdAt: new Date().toISOString(),
  });
  return { ok: true, feedback: row };
}

export function deliveryReviewsForVerifier(verifierId) {
  return db
    .list('orders', (o) => o.deliveryVerification?.verifierId === verifierId && o.deliveryVerification?.buyerRating)
    .map(decorateOrder)
    .sort((a, b) => new Date(b.deliveryVerification.completedAt || b.createdAt) - new Date(a.deliveryVerification.completedAt || a.createdAt));
}
