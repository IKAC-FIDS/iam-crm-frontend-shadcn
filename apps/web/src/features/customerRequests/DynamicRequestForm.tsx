import { PersianDatePicker } from "@/components/shared/date"
import { fromApiDate, toApiDate } from "@/lib/date/jalali"
import { useState } from "react"
import { toast } from "sonner"
import { api } from "@/lib/api"
import { portalApi } from "@/features/portalAuth/portalAuth.api"
import { unwrapApiResponse, getApiErrorMessage } from "@/lib/apiResponse"
import type { FormSchema } from "./customerRequests.types"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"

export function DynamicRequestForm({
  requestId,
  internal = false,
  schema,
  value,
  onChange,
  errors = {},
  disabled = false,
}: {
  requestId?: string
  internal?: boolean
  schema: FormSchema
  value: Record<string, unknown>
  onChange: (v: Record<string, unknown>) => void
  errors?: Record<string, string>
  disabled?: boolean
}) {
  const [uploading, setUploading] = useState(false)
  const [names, setNames] = useState<Record<string, string>>({})
  const base = `${internal ? "/customer-requests" : "/portal/requests"}/${requestId}/files`
  async function upload(key: string, file: File) {
    if (!requestId) {
      set(key, file)
      return
    }
    setUploading(true)
    try {
      const result = await uploadFormFile(requestId, key, file)
      setNames(old => ({ ...old, [result.id]: file.name }))
      set(key, result.id)
      toast.success("فایل بارگذاری شد. تغییرات پیش‌نویس را ذخیره کنید.")
    } catch (error) {
      toast.error(getApiErrorMessage(error, "بارگذاری ناموفق بود"))
    } finally {
      setUploading(false)
    }
  }
  async function download(id: string) {
    try {
      const response = await (internal ? api : portalApi).get(`${base}/${id}/download`, { responseType: "blob" })
      const link = document.createElement("a")
      link.href = URL.createObjectURL(response.data)
      link.download = names[id] || decodeURIComponent(response.headers["content-disposition"]?.split("UTF-8''")[1] || "file")
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    } catch {
      toast.error("دریافت فایل انجام نشد")
    }
  }
  const set = (key: string, next: unknown) =>
    onChange({ ...value, [key]: next })
  return (
    <div className="space-y-5" dir="rtl">
      {schema.fields.map((f) => {
        if (
          f.visibleWhen &&
          value[f.visibleWhen.field] !== f.visibleWhen.equals
        )
          return null
        if (f.type === "SECTION")
          return (
            <h3 key={f.key} className="border-b pb-2 text-lg font-semibold">
              {f.label}
            </h3>
          )
        if (f.type === "INFO")
          return (
            <p
              key={f.key}
              className="rounded-xl bg-muted p-3 text-sm text-muted-foreground"
            >
              {f.label}
              {f.description && <span className="block">{f.description}</span>}
            </p>
          )
        const required =
          f.required ||
          (f.requiredWhen &&
            value[f.requiredWhen.field] === f.requiredWhen.equals)
        return (
          <div key={f.key} className="space-y-2">
            <Label htmlFor={f.key}>
              {f.label}
              {required && <span className="text-[var(--destructive-foreground)]"> *</span>}
            </Label>
            {f.description && (
              <p className="text-xs text-muted-foreground">{f.description}</p>
            )}
            {f.type === "PDF" || f.type === "IMAGE" ? (

              <div className="space-y-2">
                {value[f.key] ? <>
                  <span>{value[f.key] instanceof File ? (value[f.key] as File).name : names[String(value[f.key])] || "فایل ثبت‌شده"}</span>
                  {requestId && !names[String(value[f.key])] && <button type="button" className="mx-3 underline" onClick={() => void download(String(value[f.key]))}>دریافت فایل</button>}
                  {!disabled && <button type="button" disabled={uploading} className="text-[var(--destructive-foreground)]" onClick={() => set(f.key, null)}>حذف فایل</button>}
                </> : disabled && <span>فایلی ثبت نشده است</span>}
                {!disabled && <Input id={f.key} type="file" disabled={uploading}
                  accept={f.type === "PDF" ? ".pdf" : ".jpg,.jpeg,.png"}
                  onChange={event => {
                    const file = event.target.files?.[0]
                    event.target.value = ""
                    if (file) void upload(f.key, file)
                  }} />}
                {uploading && <span role="status">در حال بارگذاری…</span>}
              </div>
            ) : f.type === "DATE" ? (
              <PersianDatePicker ariaLabel={f.label} disabled={disabled}
                value={fromApiDate(String(value[f.key] ?? ""))}
                onChange={date => set(f.key, toApiDate(date))} />
            ) : f.type === "TEXTAREA" ? (
              <textarea
                id={f.key}
                disabled={disabled}
                className="min-h-28 w-full rounded-md border bg-background p-3 text-sm"
                placeholder={f.placeholder}
                value={String(value[f.key] ?? "")}
                onChange={(e) => set(f.key, e.target.value)}
              />
            ) : ["SELECT", "RADIO"].includes(f.type) ? (
              <select
                id={f.key}
                disabled={disabled}
                className="h-10 w-full rounded-md border bg-background px-3"
                value={String(value[f.key] ?? "")}
                onChange={(e) => set(f.key, e.target.value)}
              >
                <option value="">انتخاب کنید</option>
                {f.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === "MULTI_SELECT" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {f.options?.map((o) => (
                  <label
                    key={o.value}
                    className="flex items-center gap-2 rounded-md border p-2"
                  >
                    <input
                      type="checkbox"
                      disabled={disabled}
                      checked={
                        Array.isArray(value[f.key]) &&
                        (value[f.key] as unknown[]).includes(o.value)
                      }
                      onChange={(e) => {
                        const current = Array.isArray(value[f.key])
                          ? (value[f.key] as string[])
                          : []
                        set(
                          f.key,
                          e.target.checked
                            ? [...current, o.value]
                            : current.filter((x) => x !== o.value)
                        )
                      }}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            ) : ["BOOLEAN", "CHECKBOX"].includes(f.type) ? (
              <label className="flex items-center gap-2">
                <input
                  id={f.key}
                  type="checkbox"
                  disabled={disabled}
                  checked={value[f.key] === true}
                  onChange={(e) => set(f.key, e.target.checked)}
                />{" "}
                بله
              </label>
            ) : (
              <Input
                id={f.key}
                disabled={disabled}
                type={
                  f.type === "NUMBER"
                    ? "number"
                    : f.type === "EMAIL"
                      ? "email"
                      : "text"
                }
                min={f.min}
                max={f.max}
                placeholder={f.placeholder}
                value={String(value[f.key] ?? "")}
                onChange={(e) =>
                  set(
                    f.key,
                    f.type === "NUMBER"
                      ? e.target.value === ""
                        ? undefined
                        : Number(e.target.value)
                      : e.target.value
                  )
                }
              />
            )}
            {errors[f.key] && (
              <p role="alert" className="text-xs text-[var(--destructive-foreground)]">
                {errors[f.key]}
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}

export async function uploadFormFile(requestId: string, key: string, file: File) {
  const form = new FormData()
  form.append("file", file)
  const response = await portalApi.post(`/portal/requests/${requestId}/files`, form, { params: { field: key } })
  return unwrapApiResponse<{ id: string }>(response.data)
}
