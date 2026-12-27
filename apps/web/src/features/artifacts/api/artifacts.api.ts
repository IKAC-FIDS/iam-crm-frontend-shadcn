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

export async function getArtifacts(params: { entityType: ArtifactEntityType; entityId: string; page: number; limit: number; type?: ArtifactType; fileKind?: ArtifactFileKind; search?: string }) {
  const response = await api.get("/artifacts", { params })

  const raw = response.data as {
    success?: boolean
    data?: Artifact[]
    meta?: ArtifactPage["meta"]
    facets?: Partial<ArtifactFacets>
  }
  const data = Array.isArray(raw.data) ? raw.data : []
  const fallback = fallbackFacets(data)
  const facets: ArtifactFacets = {
    all: raw.facets?.all ?? fallback.all,
    image: raw.facets?.image ?? fallback.image,
    document: raw.facets?.document ?? fallback.document,
    link: raw.facets?.link ?? fallback.link,
  }

  return {
    data,
    meta: raw.meta ?? {
      total: 0,
      page: params.page,
      limit: params.limit,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    },
    facets,
  }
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
