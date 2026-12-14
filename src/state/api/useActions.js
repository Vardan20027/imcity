// Hooks for the toggles every card shares: follow (the heart) and going
// (the "Միանում եմ" chip).
//
// Whether the user follows or goes is read from their own lists (/follows,
// /events/goings), never from a local flip: the toggle replies are unseen,
// and a toggle sent twice undoes itself. So:
// - a second tap is ignored while one is in flight;
// - the new state shows at once, and stays until the list has refetched;
// - on failure it goes back, with no toast (a card has no place for an
//   error line). The status and the server's message are logged in dev.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  useAcceptInvitationMutation,
  useRejectInvitationMutation,
  useGetFollowsQuery,
  useGetMyGoingsQuery,
  useToggleFollowMutation,
  useToggleGoingMutation,
} from './index';
import { entityKey, followKeys, goingIds } from './actions';

export const logActionError = (label, error) => {
  if (__DEV__) {
    // Status and message only: never the request, which carries the token.
    console.log(`${label}: ${error?.status} ${error?.message || ''}`);
  }
};

// `current` from the server list; `run()` sends the toggle.
const useToggle = (current, run, isFetching, label) => {
  const [pending, setPending] = useState(null);
  const waiting = useRef(false);
  const busy = useRef(false);

  // Once the list has refetched after a toggle, it is the truth again, and
  // only then can the next tap go: a tap in between would toggle back with
  // nothing on screen having changed.
  useEffect(() => {
    if (waiting.current && !isFetching) {
      if (__DEV__ && pending != null && current !== pending) {
        // The toggle went through but the list doesn't show it: the row
        // readers in actions.js don't match the real reply.
        console.log(`${label}: toggled, but the refetched list still says ${current}`);
      }
      waiting.current = false;
      busy.current = false;
      setPending(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFetching, current]);

  const toggle = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setPending(!current);
    try {
      await run();
      waiting.current = true;
    } catch (error) {
      logActionError(label, error);
      setPending(null);
      busy.current = false;
    }
  }, [current, run, label]);

  return { on: pending ?? current, toggle, busy: pending != null };
};

// `entityId` null (a sample card) skips the requests and does nothing.
export const useFollow = (entityType, entityId) => {
  const skip = entityId == null;
  const follows = useGetFollowsQuery(undefined, { skip });
  const keys = useMemo(() => followKeys(follows.data), [follows.data]);
  const following = !skip && keys.has(entityKey(entityType, entityId));
  const [send] = useToggleFollowMutation();
  const run = useCallback(
    () => send({ entityType, entityId }).unwrap(),
    [send, entityType, entityId],
  );
  const state = useToggle(following, run, follows.isFetching, 'follow');
  return skip ? { on: false, toggle: () => {}, busy: false } : state;
};

export const useGoing = eventId => {
  const skip = eventId == null;
  const goings = useGetMyGoingsQuery(undefined, { skip });
  const ids = useMemo(() => goingIds(goings.data), [goings.data]);
  const going = !skip && ids.has(Number(eventId));
  const [send] = useToggleGoingMutation();
  const run = useCallback(() => send(eventId).unwrap(), [send, eventId]);
  const state = useToggle(going, run, goings.isFetching, 'going');
  return skip ? { on: false, toggle: () => {}, busy: false } : state;
};

// A one-shot request for a button (accept, decline, add, remove, invite):
// a second press while one is in flight is ignored, and `error` is the
// normalized failure for a SaveError line under the button. run() resolves
// true on success.
// Pass a shared `lock` ref (useRef(false)) to make two buttons exclusive,
// e.g. accept and decline on one row.
export const useRequest = (trigger, label, lock) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const own = useRef(false);
  const flight = lock || own;
  const run = useCallback(
    async arg => {
      if (flight.current) return false;
      flight.current = true;
      setBusy(true);
      setError(null);
      try {
        await trigger(arg).unwrap();
        return true;
      } catch (requestError) {
        logActionError(label, requestError);
        setError(requestError);
        return false;
      } finally {
        flight.current = false;
        setBusy(false);
      }
    },
    [trigger, label, flight],
  );
  return { run, busy, error };
};

// Accept or decline an event invitation (the Invites tab and the
// notifications screen). `answered` once either went through.
export const useInviteAnswer = invitationId => {
  const [acceptTrigger] = useAcceptInvitationMutation();
  const [rejectTrigger] = useRejectInvitationMutation();
  const lock = useRef(false);
  const accept = useRequest(acceptTrigger, 'invitation accept', lock);
  const reject = useRequest(rejectTrigger, 'invitation reject', lock);
  const [answered, setAnswered] = useState(false);
  const answer = async request => {
    if (invitationId == null) return;
    if (await request.run(invitationId)) setAnswered(true);
  };
  return {
    accept: () => answer(accept),
    reject: () => answer(reject),
    busy: accept.busy || reject.busy,
    error: accept.error || reject.error,
    answered,
  };
};
