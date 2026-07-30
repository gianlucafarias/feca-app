import AsyncStorage from "@react-native-async-storage/async-storage";

const USER_TAGS_KEY_PREFIX = "@feca/visit-place-tags/user/v1/";
const PLACE_TAGS_KEY_PREFIX = "@feca/visit-place-tags/place/v1/";

const MAX_TAG_LENGTH = 32;
const MAX_TAGS = 40;

export function normalizeVisitPlaceTag(raw: string): string | null {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) {
    return null;
  }
  const capped = trimmed.slice(0, MAX_TAG_LENGTH);
  return capped.charAt(0).toUpperCase() + capped.slice(1);
}

function userStorageKey(userId: string): string {
  return `${USER_TAGS_KEY_PREFIX}${userId}`;
}

function placeStorageKey(userId: string, placeKey: string): string {
  return `${PLACE_TAGS_KEY_PREFIX}${userId}/${placeKey}`;
}

function parseTags(raw: string | null): string[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed = JSON.parse(raw) as { tags?: unknown };
    if (!parsed || !Array.isArray(parsed.tags)) {
      return [];
    }
    const seen = new Set<string>();
    const next: string[] = [];
    for (const item of parsed.tags) {
      if (typeof item !== "string") {
        continue;
      }
      const normalized = normalizeVisitPlaceTag(item);
      if (!normalized) {
        continue;
      }
      const key = normalized.toLowerCase();
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      next.push(normalized);
      if (next.length >= MAX_TAGS) {
        break;
      }
    }
    return next;
  } catch {
    return [];
  }
}

export function mergeVisitPlaceTags(userTags: string[], placeTags: string[]): string[] {
  const seen = new Set<string>();
  const merged: string[] = [];
  for (const tag of [...placeTags, ...userTags]) {
    const key = tag.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    merged.push(tag);
  }
  return merged.slice(0, MAX_TAGS);
}

export async function readUserVisitPlaceTags(userId: string): Promise<string[]> {
  const raw = await AsyncStorage.getItem(userStorageKey(userId));
  return parseTags(raw);
}

export async function readPlaceVisitPlaceTags(
  userId: string,
  placeKey: string,
): Promise<string[]> {
  if (!placeKey.trim()) {
    return [];
  }
  const raw = await AsyncStorage.getItem(placeStorageKey(userId, placeKey.trim()));
  return parseTags(raw);
}

async function writeTags(key: string, tags: string[]): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify({ tags }));
}

export async function addUserVisitPlaceTag(
  userId: string,
  rawLabel: string,
): Promise<string[]> {
  const normalized = normalizeVisitPlaceTag(rawLabel);
  if (!normalized) {
    return readUserVisitPlaceTags(userId);
  }
  const current = await readUserVisitPlaceTags(userId);
  const key = normalized.toLowerCase();
  if (current.some((tag) => tag.toLowerCase() === key)) {
    return current;
  }
  const next = [normalized, ...current].slice(0, MAX_TAGS);
  await writeTags(userStorageKey(userId), next);
  return next;
}

export async function addPlaceVisitPlaceTag(
  userId: string,
  placeKey: string,
  rawLabel: string,
): Promise<string[]> {
  const normalized = normalizeVisitPlaceTag(rawLabel);
  if (!normalized || !placeKey.trim()) {
    return readPlaceVisitPlaceTags(userId, placeKey);
  }
  const current = await readPlaceVisitPlaceTags(userId, placeKey);
  const key = normalized.toLowerCase();
  if (current.some((tag) => tag.toLowerCase() === key)) {
    return current;
  }
  const next = [normalized, ...current].slice(0, MAX_TAGS);
  await writeTags(placeStorageKey(userId, placeKey.trim()), next);
  return next;
}

export async function ensureVisitPlaceTags(
  userId: string,
  placeKey: string | undefined,
  tags: string[],
): Promise<void> {
  for (const tag of tags) {
    await addUserVisitPlaceTag(userId, tag);
    if (placeKey?.trim()) {
      await addPlaceVisitPlaceTag(userId, placeKey, tag);
    }
  }
}
