import React, { ReactNode, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useNetInfo } from "@react-native-community/netinfo";
import { db } from "../firebase-config";
import { collection, doc, setDoc, deleteDoc, getDocs } from "firebase/firestore";
import { logger } from "../utils/logger";

export interface FavoritesContextType {
  favorites: Set<string>;
  isFavorited: (countryCode: string) => boolean;
  toggleFavorite: (countryCode: string) => Promise<void>;
  getFavorites: () => string[];
  isLoading: boolean;
}

const FavoritesContext = React.createContext<FavoritesContextType>({
  favorites: new Set(),
  isFavorited: () => false,
  toggleFavorite: async () => {},
  getFavorites: () => [],
  isLoading: true,
});

export const useFavorites = () => {
  const context = React.useContext(FavoritesContext);
  if (!context) {
    throw new Error("useFavorites must be used within FavoritesProvider");
  }
  return context;
};

const FAVORITES_STORAGE_KEY = "worldexplorer_favorites";
/** Removed codes whose remote delete has not succeeded yet. */
const PENDING_REMOVALS_STORAGE_KEY = "worldexplorer_favorites_pending_removals";

/** The country codes of a stored list; a missing or corrupt value has none. */
const parseCodes = (stored: string | null): string[] => {
  try {
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed)
      ? parsed.filter((code): code is string => typeof code === "string")
      : [];
  } catch {
    return [];
  }
};

export const FavoritesProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  // Latest committed set. toggleFavorite reads it instead of the render closure,
  // so two taps before a re-render (double tap) both build on the previous one.
  const favoritesRef = useRef<Set<string>>(new Set());
  const netInfo = useNetInfo();

  // The only codes that may be deleted remotely. A code that is merely absent
  // locally (new install, lost or corrupt storage) is never deleted.
  const pendingRemovalsRef = useRef<Set<string>>(new Set());
  // Set when reading the stored removals threw: nothing is written over them
  // until a retry reads them.
  const pendingReadFailedRef = useRef(false);
  // How many times each code was toggled in this session. A toggled code's state
  // is newer than storage, and newer than a remote write started before it.
  const revisionsRef = useRef<Map<string, number>>(new Map());
  // Settles when the initial load is done. A toggle waits for it, so it builds
  // on the loaded set and is neither overwritten by it nor saved over it.
  const loadPromiseRef = useRef<Promise<void> | null>(null);
  // Set when reading the stored favorites threw (not when they are merely corrupt).
  // The stored value may be valid, so nothing is written until a retry reads it.
  const readFailedRef = useRef(false);

  /** Merges the stored pending removals into the session's. */
  const readPendingRemovals = async () => {
    try {
      const stored = await AsyncStorage.getItem(PENDING_REMOVALS_STORAGE_KEY);
      parseCodes(stored)
        .filter((code) => !revisionsRef.current.has(code))
        .forEach((code) => pendingRemovalsRef.current.add(code));
      pendingReadFailedRef.current = false;
    } catch (error) {
      pendingReadFailedRef.current = true;
      logger.error("Failed to load pending favorite removals", {
        context: "FavoritesContext",
        timestamp: new Date().toISOString(),
        metadata: {
          error: error instanceof Error ? error.message : String(error),
        },
      });
    }
  };

  /**
   * Writes the favorites and the pending removals in one call, so a killed app
   * cannot keep one change without the other. Removals that could not be read
   * are read first, and left alone if that fails again.
   */
  const persist = async (writeFavorites: boolean, writeRemovals: boolean) => {
    if (writeRemovals && pendingReadFailedRef.current) {
      await readPendingRemovals();
    }
    // Read after the await, so a later toggle is never overwritten by this one.
    const entries: Array<[string, string]> = [];
    if (writeFavorites) {
      entries.push([FAVORITES_STORAGE_KEY, JSON.stringify(Array.from(favoritesRef.current))]);
    }
    if (writeRemovals && !pendingReadFailedRef.current) {
      entries.push([
        PENDING_REMOVALS_STORAGE_KEY,
        JSON.stringify(Array.from(pendingRemovalsRef.current)),
      ]);
    }
    if (entries.length === 0) {
      return;
    }
    try {
      await AsyncStorage.multiSet(entries);
    } catch (error) {
      logger.error("Failed to save favorites", {
        context: "FavoritesContext",
        timestamp: new Date().toISOString(),
        metadata: {
          error: error instanceof Error ? error.message : String(error),
        },
      });
    }
  };

  /**
   * Forgets a removal after its remote delete succeeded, unless the code was
   * toggled since the delete started (`revision` is its count at that time).
   */
  const settleRemoval = async (countryCode: string, revision: number | undefined) => {
    if (
      revisionsRef.current.get(countryCode) === revision &&
      pendingRemovalsRef.current.delete(countryCode)
    ) {
      await persist(false, true);
    }
  };

  // Load favorites from AsyncStorage on mount
  useEffect(() => {
    const loadFavorites = async () => {
      try {
        const stored = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
        if (stored) {
          // A value of the wrong shape is left in storage untouched until the
          // user changes their favorites, and does not license deleting remote ones.
          const parsed: unknown = JSON.parse(stored);
          if (Array.isArray(parsed)) {
            const loaded = new Set<string>(
              parsed.filter((code): code is string => typeof code === "string"),
            );
            favoritesRef.current = loaded;
            setFavorites(loaded);
          }
        }
      } catch (error) {
        readFailedRef.current = true;
        logger.error("Failed to load favorites", {
          context: "FavoritesContext",
          timestamp: new Date().toISOString(),
          metadata: {
            error: error instanceof Error ? error.message : String(error),
          },
        });
      }
      await readPendingRemovals();
      // A favorite cannot also be awaiting removal. Nothing is dropped, or
      // written, if either key could not be read: that side is then empty.
      const stale = Array.from(favoritesRef.current).filter((code) =>
        pendingRemovalsRef.current.delete(code),
      );
      if (stale.length > 0) {
        await persist(false, true);
      }
      setIsLoading(false);
    };
    const pending: Promise<void> = loadFavorites().then(() => {
      // Under StrictMode the effect runs twice; only the latest load may clear the ref.
      if (loadPromiseRef.current === pending) {
        loadPromiseRef.current = null;
      }
    });
    loadPromiseRef.current = pending;
    // Loads once on mount; the helpers it calls only use refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // TODO: Replace with the actual authenticated user ID once auth is wired up.
  const userId = "user-123";

  const getFavoritesCollection = () => collection(db, "users", userId, "favorites");

  /**
   * Reconcile local favorites with Firestore: write any favorite that's missing
   * remotely and delete every pending removal, listed remotely or not (deleting
   * a missing document succeeds, which clears the entry). Used for full
   * sync (e.g. when transitioning from offline to online), not for routine
   * per-toggle updates.
   */
  const reconcileFavoritesWithFirebase = async () => {
    try {
      const favoritesCollection = getFavoritesCollection();
      const snapshot = await getDocs(favoritesCollection);
      const remoteCodes = new Set(snapshot.docs.map((d) => d.id));
      // Read after the await: a favorite toggled while Firestore answered counts.
      const current = favoritesRef.current;

      const toAdd = Array.from(current).filter((code) => !remoteCodes.has(code));
      // None while the favorites are unread: a pending code may be one of them.
      const toDelete = readFailedRef.current
        ? []
        : Array.from(pendingRemovalsRef.current).filter((code) => !current.has(code));

      await Promise.all([
        ...toAdd.map((countryCode) =>
          setDoc(doc(favoritesCollection, countryCode), {
            countryCode,
            addedAt: new Date(),
          }),
        ),
        ...toDelete.map(async (countryCode) => {
          const revision = revisionsRef.current.get(countryCode);
          await deleteDoc(doc(favoritesCollection, countryCode));
          await settleRemoval(countryCode, revision);
        }),
      ]);

      logger.info("Favorites reconciled with Firebase", {
        context: "FavoritesContext",
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      logger.warn("Failed to reconcile favorites with Firebase", {
        context: "FavoritesContext",
        timestamp: new Date().toISOString(),
        metadata: {
          error: error instanceof Error ? error.message : String(error),
        },
      });
    }
  };

  // Perform a full reconciliation whenever we (re)gain connectivity, so any
  // changes made while offline are pushed to Firestore. It waits for the
  // stored favorites and pending removals to load: both decide what it writes.
  useEffect(() => {
    if (netInfo.isConnected && !isLoading) {
      void reconcileFavoritesWithFirebase();
    }
    // Re-runs on connectivity or load changes only; per-toggle changes are
    // synced in toggleFavorite.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netInfo.isConnected, isLoading]);

  /**
   * After a failed initial read, tries again before the first write. Returns
   * whether writing is safe; on success the stored favorites are merged in.
   */
  const canWriteStorage = async (): Promise<boolean> => {
    if (!readFailedRef.current) {
      return true;
    }
    try {
      const stored = await AsyncStorage.getItem(FAVORITES_STORAGE_KEY);
      let parsed: unknown = [];
      try {
        parsed = stored ? JSON.parse(stored) : [];
      } catch {
        // Readable but corrupt: nothing to keep, same as on a normal load.
      }
      if (Array.isArray(parsed)) {
        const merged = new Set(favoritesRef.current);
        parsed.forEach(
          (code) => typeof code === "string" && !revisionsRef.current.has(code) && merged.add(code),
        );
        favoritesRef.current = merged;
        setFavorites(merged);
      }
      readFailedRef.current = false;
      return true;
    } catch {
      return false;
    }
  };

  const toggleFavorite = async (countryCode: string) => {
    // Only while the initial load is pending; afterwards a toggle starts at once.
    if (loadPromiseRef.current) {
      await loadPromiseRef.current;
    }
    // Awaited only after a failed read, so a plain toggle stays synchronous up to its save.
    const writable = readFailedRef.current ? await canWriteStorage() : true;
    const updated = new Set(favoritesRef.current);
    const isRemoving = updated.has(countryCode);
    const revision = (revisionsRef.current.get(countryCode) ?? 0) + 1;
    revisionsRef.current.set(countryCode, revision);
    let pendingChanged: boolean;
    if (isRemoving) {
      updated.delete(countryCode);
      pendingRemovalsRef.current.add(countryCode);
      pendingChanged = true;
    } else {
      updated.add(countryCode);
      pendingChanged = pendingRemovalsRef.current.delete(countryCode);
    }
    favoritesRef.current = updated;
    setFavorites(updated);

    // Favorites are not written while the stored value could not be read: it may
    // be valid and must not be replaced by a list built from empty state. The
    // removals are saved along with them, which repairs an earlier failed save;
    // an unread removal list may still hold a code that was just added back.
    await persist(writable, writable || pendingChanged || pendingReadFailedRef.current);

    // Sync this single change to Firebase in real time when online, instead
    // of waiting for the next full reconciliation pass.
    // A newer toggle of this code, made while saving, syncs itself.
    if (netInfo.isConnected && revisionsRef.current.get(countryCode) === revision) {
      try {
        const favoritesCollection = getFavoritesCollection();
        if (isRemoving) {
          await deleteDoc(doc(favoritesCollection, countryCode));
          await settleRemoval(countryCode, revision);
        } else {
          await setDoc(doc(favoritesCollection, countryCode), {
            countryCode,
            addedAt: new Date(),
          });
        }
      } catch (error) {
        logger.warn("Failed to sync favorite to Firebase", {
          context: "FavoritesContext",
          timestamp: new Date().toISOString(),
          metadata: {
            error: error instanceof Error ? error.message : String(error),
          },
        });
      }
    }
  };

  const isFavorited = (countryCode: string) => favorites.has(countryCode);
  const getFavorites = () => Array.from(favorites);

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        isFavorited,
        toggleFavorite,
        getFavorites,
        isLoading,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
};
