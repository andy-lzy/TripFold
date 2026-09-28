import { createAccountCache, accountKeys } from './account-cache';

test('sign-out clears cached queries and mutations; signing back in starts empty', () => {
  const cache = createAccountCache();
  const a = cache.transition('a');
  a.client.setQueryData(accountKeys.trips('a'), ['private trip']);
  a.client.getMutationCache().build(a.client, { mutationFn: async () => 'private result' });
  const signedOut = cache.transition(null);
  expect(a.client.getQueryCache().getAll()).toHaveLength(0);
  expect(a.client.getMutationCache().getAll()).toHaveLength(0);
  expect(signedOut.client).not.toBe(a.client);
  const signedBackIn = cache.transition('a');
  expect(signedBackIn.client).not.toBe(a.client);
  expect(signedBackIn.client.getQueryData(accountKeys.trips('a'))).toBeUndefined();
});

test('same-user auth events preserve cached data and mounted-screen generation', () => {
  const cache = createAccountCache();
  const a = cache.transition('a');
  a.client.setQueryData(accountKeys.trips('a'), ['trip']);
  expect(cache.transition('a')).toEqual(a);
  expect(a.client.getQueryData(accountKeys.trips('a'))).toEqual(['trip']);
});

test('switching directly between accounts cancels an in-flight query', async () => {
  const cache = createAccountCache();
  const a = cache.transition('a');
  let finish!: (value: string[]) => void;
  let signal!: AbortSignal;
  const request = a.client.fetchQuery({
    queryKey: accountKeys.trips('a'),
    queryFn: (context) => {
      signal = context.signal;
      return new Promise<string[]>((resolve) => { finish = resolve; });
    },
  }).catch(() => undefined);
  const b = cache.transition('b');
  expect(signal.aborted).toBe(true);
  finish(['private trip']);
  await request;
  expect(a.client.getQueryCache().getAll()).toHaveLength(0);
  expect(b.client.getQueryCache().getAll()).toHaveLength(0);
});

test('late mutation rollback cannot refill the new account cache', async () => {
  const cache = createAccountCache();
  const a = cache.transition('a');
  let fail!: (reason: Error) => void;
  let started!: () => void;
  const ready = new Promise<void>((resolve) => { started = resolve; });
  const mutation = a.client.getMutationCache().build(a.client, {
    mutationFn: () => new Promise<void>((_resolve, reject) => {
      fail = reject;
      started();
    }),
    onError: () => { a.client.setQueryData(accountKeys.items('a', 'trip'), ['private item']); },
  });
  const request = mutation.execute(undefined).catch(() => undefined);
  await ready;
  const b = cache.transition('b');
  fail(new Error('write failed'));
  await request;
  expect(b.client.getQueryCache().getAll()).toHaveLength(0);
  expect(cache.transition('a').client.getQueryCache().getAll()).toHaveLength(0);
});

test('the same shared trip has distinct keys for each account', () => {
  for (const key of [accountKeys.trip, accountKeys.days, accountKeys.items]) {
    expect(key('a', 'shared')).not.toEqual(key('b', 'shared'));
  }
  expect(accountKeys.trips('a')).not.toEqual(accountKeys.trips('b'));
});
