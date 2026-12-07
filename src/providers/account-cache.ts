import { QueryClient } from '@tanstack/react-query';

/** A new identity gets a new client so late mutations cannot refill its cache. */
export function createAccountCache() {
  let userId: string | null = null;
  let generation = 0;
  let client = new QueryClient();

  return {
    current: () => ({ client, generation }),
    transition(nextUserId: string | null) {
      if (nextUserId !== userId) {
        client.clear(); // destroys/cancels queries and clears mutation cache
        client = new QueryClient();
        userId = nextUserId;
        generation += 1;
      }
      return { client, generation };
    },
  };
}

export const accountKeys = {
  stayOverrides: (userId: string | undefined, id: string | undefined) =>
    ['account', userId, 'stay-overrides', id] as const,
  trips: (userId: string | undefined) => ['account', userId, 'trips'] as const,
  trip: (userId: string | undefined, id: string | undefined) =>
    ['account', userId, 'trip', id] as const,
  days: (userId: string | undefined, id: string | undefined) =>
    ['account', userId, 'days', id] as const,
  items: (userId: string | undefined, id: string | undefined) =>
    ['account', userId, 'items', id] as const,
};
