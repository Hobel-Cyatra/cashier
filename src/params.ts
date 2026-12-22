import { defineParams } from '@sveltejs/kit/params';
import { paymentKinds, type Kind } from '#lib/cash/model.js';

const uuid7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const isEntityId = (value: string) => uuid7.test(value);

export const params = defineParams({
  entityId: (value) => (isEntityId(value) ? value : undefined),
  paymentKind: (value) => (paymentKinds.includes(value as Kind) ? (value as Kind) : undefined),
});
