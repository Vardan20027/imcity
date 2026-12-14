// Hooks for the social screens (Phase 4) that need navigation, kept apart
// from useActions.js so its tests needn't mock React Navigation.
import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useGetUnreadCountQuery } from './index';

// The bell badge: refetched each time a screen with a bell comes into view,
// not polled. Nothing (0) while loading or on error.
export const useUnreadCount = () => {
  const query = useGetUnreadCountQuery();
  const { refetch, isUninitialized } = query;
  useFocusEffect(
    useCallback(() => {
      if (!isUninitialized) refetch();
    }, [refetch, isUninitialized]),
  );
  return query.isError ? 0 : query.data || 0;
};
