import { jest } from '@jest/globals';
import mongoose from 'mongoose';
import CoinLedger from '../models/coinLedger.js';

const mockUser = {
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
  updateOne: jest.fn(),
};
const mockOrder = {
  create: jest.fn(),
  findById: jest.fn(),
  findOneAndUpdate: jest.fn(),
};
const mockUserHistory = {
  findOne: jest.fn(),
  updateOne: jest.fn(),
};
const mockSellProduct = {
  aggregate: jest.fn(),
};
const mockCoinLedger = {
  create: jest.fn(),
};
const mockStripe = {
  checkout: {
    sessions: {
      create: jest.fn(),
      retrieve: jest.fn(),
    },
  },
  webhooks: {
    constructEvent: jest.fn(),
  },
};

jest.unstable_mockModule('../models/user.js', () => ({ default: mockUser }));
jest.unstable_mockModule('../models/orders.js', () => ({ default: mockOrder }));
jest.unstable_mockModule('../models/userHistory.js', () => ({ default: mockUserHistory }));
jest.unstable_mockModule('../models/SellProduct.js', () => ({ default: mockSellProduct }));
jest.unstable_mockModule('../models/coinLedger.js', () => ({ default: mockCoinLedger }));
jest.unstable_mockModule('../config/queue.js', () => ({
  enqueueOrderSideEffects: jest.fn().mockResolvedValue(undefined),
}));
jest.unstable_mockModule('stripe', () => ({
  default: jest.fn(() => mockStripe),
}));

const { fulfil, releaseReservedCoins } = await import('../utils/stripeFulfillment.js');
const { processPaymentController } = await import('../controller/user.js');

describe('CoinLedger & Safe Payments', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mongoose.connection.transaction = jest.fn(async (fn) => fn({ id: 'mock-session' }));
  });

  it('defines a unique index on { refId: 1, type: 1 } in CoinLedger schema', () => {
    const indexes = CoinLedger.schema.indexes();
    const uniqueRefType = indexes.find(
      ([fields, opts]) => fields.refId === 1 && fields.type === 1 && opts?.unique === true
    );
    expect(uniqueRefType).toBeDefined();
  });

  it('fulfil() transitions Pending -> Completed once and is idempotent on duplicate calls', async () => {
    const orderId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const completedOrder = {
      _id: orderId,
      userId,
      products: [{ productId: new mongoose.Types.ObjectId(), quantity: 1, price: 110 }],
      totalAmount: 110,
      paymentStatus: 'Completed',
    };

    // First call: Pending order matched and updated
    mockOrder.findOneAndUpdate
      .mockResolvedValueOnce(completedOrder)
      // Second call (duplicate webhook): no Pending order matched
      .mockResolvedValueOnce(null);

    mockOrder.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue(completedOrder),
    });

    const first = await fulfil(orderId, 'cs_test_123');
    const second = await fulfil(orderId, 'cs_test_123');

    expect(first.alreadyCompleted).toBe(false);
    expect(second.alreadyCompleted).toBe(true);
    expect(mockUser.updateOne).toHaveBeenCalledTimes(1);
    expect(mockUserHistory.updateOne).toHaveBeenCalledTimes(1);
  });

  it('releaseReservedCoins() refunds reserved coins once on session expiration', async () => {
    const orderId = new mongoose.Types.ObjectId();
    const userId = new mongoose.Types.ObjectId();
    const expiredOrder = {
      _id: orderId,
      userId,
      coinsUsed: 50,
      paymentStatus: 'Failed',
    };

    mockOrder.findOneAndUpdate
      .mockResolvedValueOnce(expiredOrder)
      .mockResolvedValueOnce(null);
    mockOrder.findById.mockReturnValue({
      session: jest.fn().mockResolvedValue(expiredOrder),
    });

    const first = await releaseReservedCoins(orderId);
    const second = await releaseReservedCoins(orderId);

    expect(first.released).toBe(true);
    expect(second.alreadyHandled).toBe(true);
    expect(mockCoinLedger.create).toHaveBeenCalledTimes(1);
    expect(mockCoinLedger.create).toHaveBeenCalledWith(
      [expect.objectContaining({ userId, amount: 50, type: 'release', refId: String(orderId) })],
      expect.any(Object)
    );
    expect(mockUser.updateOne).toHaveBeenCalledTimes(1);
    expect(mockUser.updateOne).toHaveBeenCalledWith(
      { _id: userId },
      { $inc: { coins: 50 } },
      expect.any(Object)
    );
  });

  it('rejects second concurrent checkout with 409 when coins are already reserved', async () => {
    const userId = new mongoose.Types.ObjectId();
    const productId = new mongoose.Types.ObjectId();

    const makeCartUser = () => ({
      _id: userId,
      firstname: 'Jane',
      lastname: 'Doe',
      coins: 111,
      cart: [{ productId: { _id: productId, price: 100, title: 'Shirt' }, quantity: 1, size: 'M' }],
    });

    mockUser.findById.mockReturnValue({
      populate: jest.fn().mockImplementation(async () => makeCartUser()),
    });

    // First checkout reserves 110 coins; second concurrent checkout finds coins < 110 -> null
    mockUser.findOneAndUpdate
      .mockResolvedValueOnce({ _id: userId, coins: 0 })
      .mockResolvedValueOnce(null);

    mockOrder.create.mockResolvedValue([{}]);
    mockOrder.findById.mockResolvedValue({
      _id: new mongoose.Types.ObjectId(),
      userId,
      coinsUsed: 111,
    });
    mockSellProduct.aggregate.mockResolvedValue([]);
    mockUserHistory.findOne.mockResolvedValue({
      userId,
      orders: [],
      save: jest.fn().mockResolvedValue({}),
    });
    mockUserHistory.updateOne.mockResolvedValue({});

    const makeRes = () => {
      const r = { statusCode: 200, body: null };
      r.status = jest.fn((code) => { r.statusCode = code; return r; });
      r.json = jest.fn((data) => { r.body = data; return r; });
      return r;
    };

    const req = {
      userId,
      body: {
        paymentMethod: 'stripe',
        useCoins: true,
        address: { plotno: '1', street: 'Main', city: 'City', state: 'ST', pincode: '123456', phone: '9999999999' },
      },
    };

    const res1 = makeRes();
    const res2 = makeRes();

    await Promise.all([
      processPaymentController(req, res1),
      processPaymentController(req, res2),
    ]);

    const statuses = [res1.statusCode, res2.statusCode].sort();
    expect(statuses).toEqual([200, 409]);
    expect(mockCoinLedger.create).toHaveBeenCalledTimes(1);
  });
});
