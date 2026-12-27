import { beforeEach, describe, expect, it, vi } from "vitest"

import { api } from "@/lib/api"
import { response } from "@/test/fixtures"
import {
  getConversationChanges,
  getConversationMentionOptions,
} from "./conversations.api"

vi.mock("@/lib/api", () => ({
  api: { get: vi.fn(), post: vi.fn() },
}))

beforeEach(() => {
  vi.clearAllMocks()
})

describe("conversations API helpers", () => {
  it("sends channelId when requesting collaboration mention options", async () => {
    vi.mocked(api.get).mockResolvedValue(
      response({ data: [{ id: "u1", fullName: "همکار" }] })
    )
    const options = await getConversationMentionOptions(
      "همک",
      "channel-1"
    )
    expect(options).toEqual([{ id: "u1", fullName: "همکار" }])
    expect(api.get).toHaveBeenCalledWith("/conversations/mention-options", {
      params: { search: "همک", channelId: "channel-1" },
    })
  })

  it("omits channelId when searching all users for adding members", async () => {
    vi.mocked(api.get).mockResolvedValue(response({ data: [] }))
    await getConversationMentionOptions("sara")
    expect(api.get).toHaveBeenCalledWith("/conversations/mention-options", {
      params: { search: "sara" },
    })
  })

  it("calls the changes endpoint with the since cursor and signal", async () => {
    const payload = {
      thread: null,
      messages: [],
      unreadCount: 0,
      lastReadAt: null,
      syncedAt: "2026-12-27T10:00:00.000Z",
    }
    vi.mocked(api.get).mockResolvedValue(response(payload))
    const controller = new AbortController()
    const result = await getConversationChanges(
      "TASK",
      "task-1",
      "2026-12-27T09:00:00.000Z",
      controller.signal
    )
    expect(result).toEqual(payload)
    expect(api.get).toHaveBeenCalledWith(
      "/conversations/TASK/task-1/changes",
      {
        params: { since: "2026-12-27T09:00:00.000Z" },
        signal: controller.signal,
      }
    )
  })
})
