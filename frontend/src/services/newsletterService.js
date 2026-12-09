import { send, sendWithStatus } from './api';

// Resolves to { email, name, subscribedAt, reactivated }: 201 = new subscriber, 200 = subscribed again
// after unsubscribing. Throws ApiError with code 'already_subscribed' when the address is already active.
export const subscribe = async ({ email, name }) => {
  const { status, data } = await sendWithStatus('/newsletter/subscriptions', { method: 'POST', body: { email, name } });
  return { ...data, reactivated: status === 200 };
};

// 204 also when the address was already unsubscribed; ApiError 'not_found' for an unknown token.
export const unsubscribe = (token) =>
  send(`/newsletter/subscriptions/${encodeURIComponent(token)}`, { method: 'DELETE' });
