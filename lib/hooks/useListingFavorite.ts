import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { showToast } from '@/components/ui/Toast';
import { useAuth } from '@/lib/context/AuthContext';
import { useGuestFavoriteAuth } from '@/lib/context/GuestFavoriteAuthContext';
import { notifyFavoritesChanged, subscribeFavoritesChanged } from '@/lib/favorites/events';
import { removeListingFavorite, saveListingFavorite } from '@/lib/favorites/saveListingFavorite';
import { isLocallyFavorited, setLocalFavorite, usesLocalFavoriteStorage } from '@/lib/favorites/storage';
import { hapticLight } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';

export function useListingFavorite(listingId: string | null) {
  const { t } = useTranslation();
  const { session } = useAuth();
  const { openGuestFavoriteAuth } = useGuestFavoriteAuth();
  const [isFavorite, setIsFavorite] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  const refreshFavoriteState = useCallback(async () => {
    if (!listingId) {
      setIsFavorite(false);
      setJustSaved(false);
      return;
    }

    if (!session?.user?.id || usesLocalFavoriteStorage(listingId)) {
      // Guests keep favourites on the device; signing in merges them into the account.
      const local = await isLocallyFavorited(listingId);
      setIsFavorite(local);
      return;
    }

    const { data } = await supabase
      .from('favorites')
      .select('id')
      .eq('user_id', session.user.id)
      .eq('listing_id', listingId)
      .maybeSingle();
    setIsFavorite(!!data);
  }, [listingId, session?.user?.id]);

  useEffect(() => {
    void refreshFavoriteState();
  }, [refreshFavoriteState]);

  useEffect(() => {
    if (!listingId) return;
    return subscribeFavoritesChanged(() => {
      void refreshFavoriteState();
    });
  }, [listingId, refreshFavoriteState]);

  useEffect(() => {
    if (!justSaved) return;
    const timer = setTimeout(() => setJustSaved(false), 1600);
    return () => clearTimeout(timer);
  }, [justSaved]);

  const toggleFavorite = useCallback(async () => {
    if (!listingId) return;

    if (!session?.user?.id) {
      const wasSaved = isFavorite;
      setIsFavorite(!wasSaved);
      hapticLight();
      await setLocalFavorite(listingId, !wasSaved);
      notifyFavoritesChanged();
      showToast({
        message: t(wasSaved ? 'favorites.toastRemoved' : 'favorites.guestSaved'),
        actionLabel: wasSaved ? undefined : t('auth.register'),
        onAction: wasSaved ? undefined : () => openGuestFavoriteAuth(listingId),
      });
      return;
    }

    const previous = isFavorite;
    const next = !previous;
    setIsFavorite(next);
    if (next) {
      hapticLight();
      setJustSaved(true);
    } else {
      setJustSaved(false);
    }

    const rollback = () => {
      setIsFavorite(previous);
      setJustSaved(false);
    };

    const ok = next
      ? await saveListingFavorite(session.user.id, listingId)
      : await removeListingFavorite(session.user.id, listingId);

    if (!ok) {
      rollback();
      showToast({ tone: 'error', message: t(next ? 'favorites.toastSaveFailed' : 'favorites.toastRemoveFailed') });
      return;
    }

    // What happened + a way back (design doc: three answers).
    const userId = session.user.id;
    showToast({
      // Demo listings are saved on the device only and never get price alerts: don't promise one.
      message: t(next ? (usesLocalFavoriteStorage(listingId) ? 'favorites.toastSavedPlain' : 'favorites.toastSaved') : 'favorites.toastRemoved'),
      actionLabel: t('common.undo'),
      onAction: () => {
        void (next ? removeListingFavorite(userId, listingId) : saveListingFavorite(userId, listingId)).then((undone) => {
          if (undone) setIsFavorite(previous);
        });
      },
    });
  }, [isFavorite, listingId, openGuestFavoriteAuth, session?.user?.id, t]);

  return { isFavorite, justSaved, toggleFavorite };
}
