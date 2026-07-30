import { useCallback, useEffect, useMemo, useState } from "react";

import {
  fetchMyVisitPlaceTags,
  upsertMyVisitPlaceTag,
} from "@/lib/api/visit-place-tags";
import {
  ensureVisitPlaceTags,
  mergeVisitPlaceTags,
  readPlaceVisitPlaceTags,
  readUserVisitPlaceTags,
} from "@/lib/storage/visit-place-tags";

export function useVisitPlaceTags(options: {
  accessToken?: string;
  userId: string | undefined;
  placeKey: string | undefined;
}) {
  const { accessToken, userId, placeKey } = options;
  const [userTags, setUserTags] = useState<string[]>([]);
  const [placeTags, setPlaceTags] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!userId) {
      setUserTags([]);
      setPlaceTags([]);
      setReady(false);
      return;
    }

    let cancelled = false;
    setReady(false);

    void (async () => {
      try {
        if (accessToken) {
          const remote = await fetchMyVisitPlaceTags(accessToken, {
            googlePlaceId: placeKey,
          });
          if (!cancelled) {
            setUserTags(remote.userTags);
            setPlaceTags(remote.placeTags);
          }
          return;
        }

        const [loadedUserTags, loadedPlaceTags] = await Promise.all([
          readUserVisitPlaceTags(userId),
          placeKey?.trim()
            ? readPlaceVisitPlaceTags(userId, placeKey.trim())
            : Promise.resolve([]),
        ]);
        if (!cancelled) {
          setUserTags(loadedUserTags);
          setPlaceTags(loadedPlaceTags);
        }
      } catch {
        const [loadedUserTags, loadedPlaceTags] = await Promise.all([
          readUserVisitPlaceTags(userId),
          placeKey?.trim()
            ? readPlaceVisitPlaceTags(userId, placeKey.trim())
            : Promise.resolve([]),
        ]);
        if (!cancelled) {
          setUserTags(loadedUserTags);
          setPlaceTags(loadedPlaceTags);
        }
      } finally {
        if (!cancelled) {
          setReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [accessToken, placeKey, userId]);

  const availableTags = useMemo(
    () => mergeVisitPlaceTags(userTags, placeTags),
    [placeTags, userTags],
  );

  const addCustomTag = useCallback(
    async (rawLabel: string): Promise<string | null> => {
      if (!userId) {
        return null;
      }

      if (accessToken) {
        try {
          const remote = await upsertMyVisitPlaceTag(accessToken, {
            label: rawLabel,
            googlePlaceId: placeKey,
          });
          setUserTags(remote.userTags);
          setPlaceTags(remote.placeTags);
          const normalized = remote.tags.find(
            (tag) => tag.toLowerCase() === rawLabel.trim().toLowerCase(),
          );
          return normalized ?? null;
        } catch {
          // Fallback local below.
        }
      }

      await ensureVisitPlaceTags(userId, placeKey, [rawLabel]);
      const [nextUserTags, nextPlaceTags] = await Promise.all([
        readUserVisitPlaceTags(userId),
        placeKey?.trim()
          ? readPlaceVisitPlaceTags(userId, placeKey.trim())
          : Promise.resolve([]),
      ]);
      setUserTags(nextUserTags);
      setPlaceTags(nextPlaceTags);
      const merged = mergeVisitPlaceTags(nextUserTags, nextPlaceTags);
      return (
        merged.find((tag) => tag.toLowerCase() === rawLabel.trim().toLowerCase()) ??
        null
      );
    },
    [accessToken, placeKey, userId],
  );

  const persistSelectedTags = useCallback(
    async (tags: string[]) => {
      if (!userId || tags.length < 1) {
        return;
      }
      await ensureVisitPlaceTags(userId, placeKey, tags);
      if (accessToken) {
        try {
          const remote = await fetchMyVisitPlaceTags(accessToken, {
            googlePlaceId: placeKey,
          });
          setUserTags(remote.userTags);
          setPlaceTags(remote.placeTags);
          return;
        } catch {
          // Local refresh below.
        }
      }
      const [nextUserTags, nextPlaceTags] = await Promise.all([
        readUserVisitPlaceTags(userId),
        placeKey?.trim()
          ? readPlaceVisitPlaceTags(userId, placeKey.trim())
          : Promise.resolve([]),
      ]);
      setUserTags(nextUserTags);
      setPlaceTags(nextPlaceTags);
    },
    [accessToken, placeKey, userId],
  );

  return {
    addCustomTag,
    availableTags,
    persistSelectedTags,
    ready,
  };
}
