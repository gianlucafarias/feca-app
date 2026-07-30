import type { FeedItem } from "@/types/feca";

/**
 * Keeps the city feed complementary to the network feed. A visit can qualify
 * for both sources, but the user should only see it once on the same screen.
 */
export function excludeDuplicateFeedItems(
  candidates: FeedItem[],
  alreadyVisible: FeedItem[],
): FeedItem[] {
  const visibleVisitIds = new Set(alreadyVisible.map((item) => item.visit.id));
  return candidates.filter((item) => !visibleVisitIds.has(item.visit.id));
}
