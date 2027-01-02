import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasTier, nextOrderStatus, parseEventTime } from '../src/services/shippingStatus';

test('status moves forward only', () => {
  assert.equal(nextOrderStatus('Placed', 'assigned_for_seller_pickup'), 'Packed');
  assert.equal(nextOrderStatus('Packed', 'picked'), 'Shipped');
  assert.equal(nextOrderStatus('Shipped', 'delivered'), 'Delivered');
  assert.equal(nextOrderStatus('Delivered', 'ofd'), null);
  assert.equal(nextOrderStatus('Cancelled', 'delivered'), null);
  assert.equal(nextOrderStatus('Shipped', 'unknown_code'), null);
});

test('timestamps without a zone are read as IST', () => {
  assert.equal(parseEventTime('2027-01-02 10:30:00'), '2027-01-02T05:00:00.000Z');
});

test('serviceability needs the matching tier', () => {
  const response = [{ code: 560034, services: ['Regular'] }];
  assert.equal(hasTier(response, '560034', 'regular'), true);
  assert.equal(hasTier(response, '560034', 'Surface'), false);
  assert.equal(hasTier([], '560034', 'Regular'), false);
});