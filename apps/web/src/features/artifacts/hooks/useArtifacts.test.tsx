import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  useDeleteArtifact,
  useUnlinkArtifact,
  useUploadArtifact,
} from "./useArtifacts"

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  upload: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
  unlink: vi.fn(),
}))

vi.mock("../api/artifacts.api", () => ({
  getArtifacts: (...args: unknown[]) => mocks.get(...args),
  uploadArtifact: (...args: unknown[]) => mocks.upload(...args),
  createExternalArtifact: (...args: unknown[]) => mocks.create(...args),
  deleteArtifact: (...args: unknown[]) => mocks.remove(...args),
  unlinkArtifact: (...args: unknown[]) => mocks.unlink(...args),
}))

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const invalidateSpy = vi.spyOn(client, "invalidateQueries")
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, invalidateSpy, wrapper }
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.upload.mockResolvedValue({ id: "a1" })
  mocks.create.mockResolvedValue({ id: "a1" })
  mocks.remove.mockResolvedValue(undefined)
  mocks.unlink.mockResolvedValue(undefined)
})

describe("artifact mutation cache invalidation", () => {
  it("invalidates both artifact list and collaboration channel summary after upload", async () => {
    const { invalidateSpy, wrapper } = setup()
    const { result } = renderHook(
      () => useUploadArtifact("COLLABORATION_CHANNEL", "channel-1"),
      { wrapper }
    )
    await act(async () => {
      await result.current.mutateAsync({
        entityType: "COLLABORATION_CHANNEL",
        entityId: "channel-1",
        file: new File(["hello"], "doc.pdf", { type: "application/pdf" }),
        relationType: "ATTACHMENT",
      })
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["artifacts", "COLLABORATION_CHANNEL", "channel-1"],
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["collaboration", "channels", "channel-1", "summary"],
    })
    expect(invalidateSpy).not.toHaveBeenCalledWith({
      queryKey: ["collaboration"],
    })
  })

  it("invalidates the channel summary after delete and unlink", async () => {
    const { invalidateSpy, wrapper } = setup()
    const deleteHook = renderHook(
      () => useDeleteArtifact("COLLABORATION_CHANNEL", "channel-2"),
      { wrapper }
    )
    await act(async () => {
      await deleteHook.result.current.mutateAsync("a1")
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["collaboration", "channels", "channel-2", "summary"],
    })

    invalidateSpy.mockClear()
    const unlinkHook = renderHook(
      () => useUnlinkArtifact("COLLABORATION_CHANNEL", "channel-2"),
      { wrapper }
    )
    await act(async () => {
      await unlinkHook.result.current.mutateAsync({
        id: "a1",
        linkId: "l1",
      })
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["collaboration", "channels", "channel-2", "summary"],
    })
  })

  it("does not invalidate collaboration summary for non-channel entities", async () => {
    const { invalidateSpy, wrapper } = setup()
    const { result } = renderHook(
      () => useDeleteArtifact("TASK", "task-1"),
      { wrapper }
    )
    await act(async () => {
      await result.current.mutateAsync("a1")
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ["artifacts", "TASK", "task-1"],
    })
    expect(
      invalidateSpy.mock.calls.some(([args]) => {
        const key = args?.queryKey
        return Array.isArray(key) && key[0] === "collaboration"
      })
    ).toBe(false)
  })
})
