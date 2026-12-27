import { api } from "@/lib/api"
import { unwrapApiResponse } from "@/lib/apiResponse"
import type { Artifact, ArtifactEntityType, ArtifactFacets, ArtifactFileKind, ArtifactPage, ArtifactProvider, ArtifactRelationType, ArtifactType } from "../types/artifact.types"

function fallbackFacets(items: Artifact[]): ArtifactFacets {
  const image = items.filter(
    (item) => item.type === "FILE" && item.mimeType?.startsWith("image/")
  ).length
  const link = items.filter((item) => item.type === "EXTERNAL_URL").length
  const file = items.filter((item) => item.type === "FILE").length
  return {
    all: file + link,
    image,
    document: Math.max(0, file - image),
    link,
  }
}

type ArtifactListParams = {
  entityType: ArtifactEntityType
  entityId: string
  page: number
  limit: number
  type?: ArtifactType
  fileKind?: ArtifactFileKind
  search?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function readNumber(value: unknown) {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined
}

function readFacets(
  value: unknown
): Partial<ArtifactFacets> | undefined {
  if (!isRecord(value)) return undefined
  return {
    all: readNumber(value.all),
    image: readNumber(value.image),
    document: readNumber(value.document),
    link: readNumber(value.link),
  }
}

export function parseArtifactList(
  payload: unknown,
  params: ArtifactListParams
): ArtifactPage {
  const root = isRecord(payload) ? payload : {}
  // Support both:
  //   { success, data: Artifact[], meta: { facets } }
  //   { success, data: { data: Artifact[], meta, facets } }
  const nested = isRecord(root.data) ? root.data : null
  const container = nested ?? root
  const dataSource = Array.isArray(container.data)
    ? container.data
    : Array.isArray(root.data)
      ? root.data
      : []
  const data = dataSource as Artifact[]
  const metaSource = isRecord(root.meta)
    ? root.meta
    : isRecord(container.meta)
      ? container.meta
      : undefined
  const facetsSource =
    readFacets(metaSource?.facets) ??
    readFacets(container.facets) ??
    readFacets(root.facets)
  const fallback = fallbackFacets(data)
  const facets: ArtifactFacets = {
    all: facetsSource?.all ?? fallback.all,
    image: facetsSource?.image ?? fallback.image,
    document: facetsSource?.document ?? fallback.document,
    link: facetsSource?.link ?? fallback.link,
  }
  const meta: ArtifactPage["meta"] = metaSource
    ? {
        total: readNumber(metaSource.total) ?? 0,
        page: readNumber(metaSource.page) ?? params.page,
        limit: readNumber(metaSource.limit) ?? params.limit,
        totalPages: readNumber(metaSource.totalPages) ?? 0,
        hasNext: Boolean(metaSource.hasNext),
        hasPrevious: Boolean(metaSource.hasPrevious),
      }
    : {
        total: 0,
        page: params.page,
        limit: params.limit,
        totalPages: 0,
        hasNext: false,
        hasPrevious: false,
      }
  return { data, meta, facets }
}

export async function getArtifacts(params: ArtifactListParams) {
  const response = await api.get("/artifacts", { params })
  return parseArtifactList(response.data, params)
}

export async function uploadArtifact(input: { entityType: ArtifactEntityType; entityId: string; file: File; name?: string; description?: string; versionLabel?: string; category?: string; confidentiality?: string; relationType: ArtifactRelationType; onProgress?: (percent: number) => void }) {
  const form = new FormData()
  form.append("file", input.file); form.append("entityType", input.entityType); form.append("entityId", input.entityId); form.append("relationType", input.relationType)
  if (input.name?.trim()) form.append("name", input.name.trim())
  if (input.description?.trim()) form.append("description", input.description.trim())
  if (input.versionLabel?.trim()) form.append("versionLabel", input.versionLabel.trim())
  if (input.category?.trim()) form.append("category", input.category.trim())
  if (input.confidentiality?.trim()) form.append("confidentiality", input.confidentiality.trim())
  const response = await api.post("/artifacts/upload", form, { onUploadProgress: (event) => input.onProgress?.(event.total ? Math.round((event.loaded / event.total) * 100) : 0) })
  return unwrapApiResponse<Artifact>(response.data)
}

export async function createExternalArtifact(input: { entityType: ArtifactEntityType; entityId: string; name: string; externalUrl: string; provider: ArtifactProvider; description?: string; relationType: ArtifactRelationType; metadata?: Record<string, unknown> }) {
  const response = await api.post("/artifacts/external", input)
  return unwrapApiResponse<Artifact>(response.data)
}

export async function deleteArtifact(id: string) { await api.delete(`/artifacts/${id}`) }
export async function unlinkArtifact(id: string, linkId: string) { await api.delete(`/artifacts/${id}/links/${linkId}`) }
export async function downloadArtifact(id: string, fileName: string) {
  const response = await api.get(`/attachments/${id}/download`, { responseType: "blob" })
  const url = URL.createObjectURL(response.data as Blob); const anchor = document.createElement("a")
  anchor.href = url; anchor.download = fileName; document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url)
}
