import { describe, expect, it } from "vitest";

import type { FeedItem } from "@/types/feca";

import { excludeDuplicateFeedItems } from "./exclude-duplicate-feed-items";

function item(id: string, visitId: string): FeedItem {
  return { id, visit: { id: visitId } } as FeedItem;
}

describe("excludeDuplicateFeedItems", () => {
  it("removes visits already visible in the network section", () => {
    const network = [item("network-1", "visit-1")];
    const city = [
      item("city-copy", "visit-1"),
      item("city-2", "visit-2"),
    ];

    expect(excludeDuplicateFeedItems(city, network)).toEqual([
      item("city-2", "visit-2"),
    ]);
  });

  it("preserves city items when the network is empty", () => {
    const city = [item("city-1", "visit-1")];

    expect(excludeDuplicateFeedItems(city, [])).toEqual(city);
  });
});
