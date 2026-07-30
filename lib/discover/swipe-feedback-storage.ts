import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY_PASS = "@feca/swipe-pass-ids";
const KEY_LIKE = "@feca/swipe-like-ids";

async function readIdSet(key: string): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw?.trim()) {
      return new Set();
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return new Set();
    }
    return new Set(
      parsed.filter((id): id is string => typeof id === "string" && id.length > 0),
    );
  } catch {
    return new Set();
  }
}

async function writeIds(key: string, ids: Set<string>) {
  await AsyncStorage.setItem(key, JSON.stringify([...ids]));
}

export async function getSwipePassedIds(): Promise<Set<string>> {
  return readIdSet(KEY_PASS);
}

export async function getSwipeLikedIds(): Promise<Set<string>> {
  return readIdSet(KEY_LIKE);
}

export async function recordSwipePass(googlePlaceId: string) {
  const id = googlePlaceId.trim();
  if (!id) {
    return;
  }
  const set = await getSwipePassedIds();
  set.add(id);
  await writeIds(KEY_PASS, set);
}

export async function recordSwipeLike(googlePlaceId: string) {
  const id = googlePlaceId.trim();
  if (!id) {
    return;
  }
  const set = await getSwipeLikedIds();
  set.add(id);
  await writeIds(KEY_LIKE, set);
}

/** Solo pasados en esta sesión: los “me gusta” se conservan como preferencias. */
export async function clearSwipePassedIds() {
  await AsyncStorage.removeItem(KEY_PASS);
}
