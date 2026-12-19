import { useCallback, useEffect, useMemo, useState } from 'react';
import { pageItems } from './mappers';

// An infinite query's pages as one list, plus loadMore() for the scroll end.
// Items are the current filters' only: after a new search the previous
// results don't stay on screen while it loads, or after it fails.
export const usePagedList = (useInfiniteQuery, arg, options) => {
  const query = useInfiniteQuery(arg, options);
  const { currentData, hasNextPage, isFetchingNextPage, isError, fetchNextPage } = query;
  const items = useMemo(() => pageItems(currentData), [currentData]);
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isError) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, isError, fetchNextPage]);
  return { ...query, items, loadMore };
};

// For a ScrollView's onScroll: true within `offset` points of the bottom.
export const nearEnd = ({ nativeEvent }, offset = 400) => {
  const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
  return layoutMeasurement.height + contentOffset.y >= contentSize.height - offset;
};

// The value once it has stopped changing for `delay` ms (search fields).
export const useDebounced = (value, delay = 350) => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
};

// A list filtered on the device (the emotion chips) can hide every loaded
// row while more pages exist: the empty list never scrolls to its end, so
// ask for the next page here.
export const useLoadPastFilter = (list, loaded, shown) => {
  const stuck = loaded > 0 && shown === 0 && Boolean(list.hasNextPage) && !list.isFetching;
  useEffect(() => {
    if (stuck) list.loadMore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stuck]);
};
