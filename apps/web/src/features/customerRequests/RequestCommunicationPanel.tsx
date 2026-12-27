import { useRef, useState } from "react"
import { Paperclip, Send, X, Download, ShieldCheck } from "lucide-react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { Button } from "@workspace/ui/components/button"
import { api } from "@/lib/api"
import { getApiErrorMessage, unwrapApiResponse } from "@/lib/apiResponse"
import { portalApi } from "@/features/portalAuth/portalAuth.api"
import { usePortalQueryScope } from "@/features/portalAuth/portalAuth.store"
import { PortalQueryState } from "@/features/portalAuth/PortalQueryState"
import { useQueryScope } from "@/lib/queryScope"

type MessageFile = { id: string; name: string; mimeType: string; sizeBytes: number }
type Message = { id: string; position: string; body: string; authorName: string; principalType: string; visibility: string; kind: string; createdAt: string; files: MessageFile[] }
type Page = { data: Message[]; meta: { totalPages: number }; revision: number; unreadCount: number; allowedActions: { reply: boolean; requestInformation: boolean; resolve: boolean; confirmResolution: boolean; reopen: boolean } }
export function RequestCommunicationPanel({ requestId, internal = false, canManage = true }: { requestId: string; internal?: boolean; canManage?: boolean }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const scope = usePortalQueryScope(), client = useQueryClient(), http = internal ? api : portalApi
  const internalScope = useQueryScope()
  const authorizationScope = internal ? internalScope : scope
  const base = `${internal ? "/customer-requests" : "/portal/requests"}/${requestId}`
  const [page, setPage] = useState(1), [body, setBody] = useState(""), [visibility, setVisibility] = useState("CUSTOMER_VISIBLE"), [pending, setPending] = useState(false)
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID())
  const [files, setFiles] = useState<MessageFile[]>([]), [uploading, setUploading] = useState(false), [progress, setProgress] = useState(0)
  const [section, setSection] = useState<"messages" | "files" | "timeline">("messages")
  const [timelinePage, setTimelinePage] = useState(1)
  const timeline = useQuery({ queryKey: [internal ? "customer-request-timeline" : "portal-request-timeline", requestId, authorizationScope, timelinePage], enabled: section === "timeline", queryFn: async () => unwrapApiResponse<{ data: Array<{ id: string; kind: string; body: string; createdAt: string; authorName: string | null }>; meta: { hasNext: boolean } }>((await http.get(`${base}/timeline`, { params: { page: timelinePage, limit: 20 } })).data) })
  const key = [internal ? "customer-request-communication" : "portal-request-communication", requestId, authorizationScope, page]
  const query = useQuery({ queryKey: key, queryFn: async () => unwrapApiResponse<Page>((await http.get(`${base}/messages`, { params: { page, limit: 20 } })).data), refetchInterval: 30000 })
  const [confirm, setConfirm] = useState<string | null>(null)
  async function send(action = "messages") {
    if (pending || !query.data || !body.trim()) return
    setPending(true)
    try {
      await http.post(`${base}/${action}`, { body: body.trim(), attachmentIds: files.map(file => file.id), clientRequestId: requestKey, ...(internal && action === "messages" ? { visibility } : {}), ...(action !== "messages" ? { expectedRevision: query.data.revision } : {}) })
      setBody(""); setFiles([]); setRequestKey(crypto.randomUUID()); setConfirm(null); setPage(1)
      await client.invalidateQueries({ queryKey: [internal ? "customer-request-communication" : "portal-request-communication", requestId] })
      await client.invalidateQueries({ queryKey: [internal ? "customer-request-internal" : "portal-request", requestId] })
      await timeline.refetch()
      toast.success("پیام ثبت شد")
    } catch (error) { toast.error(getApiErrorMessage(error, "ثبت پیام انجام نشد؛ متن شما حفظ شده است")) }
    finally { setPending(false) }
  }
  async function upload(selected: FileList | null) {
    if (!selected || pending || uploading) return
    setUploading(true)
    try {
      for (const file of Array.from(selected).slice(0, 5 - files.length)) {
        const form = new FormData(); form.append("file", file)
        const result = unwrapApiResponse<MessageFile>((await http.post(`${base}/files`, form, { onUploadProgress: event => setProgress(event.total ? Math.round(event.loaded * 100 / event.total) : 0) })).data)
        setFiles(current => [...current, result]); setRequestKey(crypto.randomUUID())
      }
    } catch (error) { toast.error(getApiErrorMessage(error, "بارگذاری انجام نشد؛ می‌توانید دوباره تلاش کنید")) }
    finally { setUploading(false); setProgress(0) }
  }
  async function removeFile(file: MessageFile) {
    if (pending || uploading) return
    setUploading(true)
    try { await http.delete(`${base}/files/${file.id}`); setFiles(current => current.filter(value => value.id !== file.id)); setRequestKey(crypto.randomUUID()) }
    catch (error) { toast.error(getApiErrorMessage(error, "حذف فایل موقت انجام نشد")) }
    finally { setUploading(false) }
  }
  async function download(file: MessageFile) {
    try { const response = await http.get(`${base}/files/${file.id}/download`, { responseType: "blob" }); const url = URL.createObjectURL(response.data); const link = document.createElement("a"); link.href = url; link.download = file.name; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) }
    catch (error) { toast.error(getApiErrorMessage(error, "دریافت پیوست انجام نشد")) }
  }
  async function read() {
    const position = query.data?.data.reduce((highest, message) => BigInt(message.position) > BigInt(highest) ? message.position : highest, "0")
    if (!position || internal) return
    try { await http.post(`${base}/read`, { position }); await query.refetch() }
    catch (error) { toast.error(getApiErrorMessage(error, "ثبت خواندن انجام نشد")) }
  }
  return <div className="grid gap-5">
    <section aria-label="ارسال پیام جدید" className="grid gap-4 rounded-2xl border bg-card p-5">
    <div><h2 className="text-lg font-bold">ارسال پیام جدید</h2><p className="mt-1 text-xs leading-6 text-muted-foreground">پاسخ خود را بنویسید؛ پیام‌های قبلی در پایین همین بخش قرار دارند.</p></div>
    <PortalQueryState query={query} />
    {query.data?.allowedActions.reply && canManage ? <form className="grid gap-3" onSubmit={event => { event.preventDefault(); if (!uploading) void send() }}>
      <fieldset disabled={pending || uploading} className="grid gap-3">
      {internal ? <div className="flex flex-wrap items-center gap-2"><label className="text-sm" htmlFor={`message-visibility-${requestId}`}>نوع پیام</label><select id={`message-visibility-${requestId}`} aria-label="نمایش پیام" value={visibility} disabled={pending} className="h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm" onChange={event => { setVisibility(event.target.value); setConfirm(null); setRequestKey(crypto.randomUUID()) }}><option value="CUSTOMER_VISIBLE">پاسخ به مشتری</option><option value="INTERNAL_ONLY">یادداشت داخلی</option></select></div> : null}
      {internal ? <p className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${visibility === "INTERNAL_ONLY" ? "bg-[var(--warning-light)] text-[var(--warning-foreground)] dark:text-[var(--warning-foreground)]" : "bg-muted/40 text-muted-foreground"}`}><ShieldCheck className="size-4 shrink-0" />{visibility === "INTERNAL_ONLY" ? "این یادداشت و پیوست‌های آن فقط برای کارکنان قابل مشاهده است." : "متن و پیوست‌های این پیام برای مشتری قابل مشاهده خواهد بود."}</p> : null}
      <textarea aria-label="متن پیام" placeholder={visibility === "INTERNAL_ONLY" ? "یادداشت داخلی را بنویسید…" : "پاسخ یا توضیح خود را بنویسید…"} required maxLength={10000} rows={5} disabled={pending} value={body} onChange={event => { setBody(event.target.value); setRequestKey(crypto.randomUUID()) }} className="max-h-72 min-h-36 w-full resize-y rounded-xl border bg-background p-3 text-sm leading-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>تا ۵ فایل برای هر پیام؛ مستقل از پیوست‌های پیام‌های قبلی</span><span>{body.length.toLocaleString("fa-IR")} / ۱۰٬۰۰۰</span></div>
      <input ref={fileInput} className="sr-only" aria-label="پیوست‌های این پیام (حداکثر ۵ فایل برای هر پیام)" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.txt,.log,.csv,.docx,.xlsx" disabled={pending || uploading || files.length >= 5} onChange={event => { void upload(event.target.files); event.target.value = "" }} />
      <div className="flex flex-wrap items-center gap-2"><Button type="button" size="sm" variant="outline" disabled={pending || uploading || files.length >= 5} onClick={() => fileInput.current?.click()}><Paperclip className="size-4" />افزودن پیوست ({files.length.toLocaleString("fa-IR")}/۵)</Button>{uploading ? <span role="status" className="text-xs text-muted-foreground">در حال پردازش… {progress}%</span> : null}</div>
      {files.length ? <div className="grid max-h-40 gap-2 overflow-y-auto overscroll-contain">{files.map(file => <div key={file.id} className="flex min-w-0 items-center gap-2 rounded-lg border px-3 py-1 text-xs"><Paperclip className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span><span className="shrink-0 text-muted-foreground">{Math.ceil(file.sizeBytes / 1024)} KB</span><Button type="button" size="icon" variant="ghost" aria-label={`حذف پیوست موقت ${file.name}`} onClick={() => void removeFile(file)}><X className="size-4" /></Button></div>)}</div> : null}
      <div className="flex flex-wrap gap-2 border-t pt-3"><Button type="submit" disabled={pending || !body.trim()}><Send className="size-4" />{pending ? "در حال ارسال…" : visibility === "INTERNAL_ONLY" ? "ثبت یادداشت داخلی" : "ارسال پیام"}</Button>
        {internal && query.data.allowedActions.requestInformation ? <Button type="button" variant="outline" disabled={pending || !body.trim()} onClick={() => setConfirm("request-information")}>درخواست اطلاعات تکمیلی</Button> : null}
        {internal && query.data.allowedActions.resolve ? <Button type="button" variant="outline" disabled={pending || !body.trim()} onClick={() => setConfirm("resolve")}>اعلام نتیجه درخواست</Button> : null}
        {!internal && query.data.allowedActions.confirmResolution ? <Button type="button" variant="outline" disabled={pending || !body.trim()} onClick={() => setConfirm("confirm-resolution")}>تأیید نتیجه و بستن درخواست</Button> : null}
        {!internal && query.data.allowedActions.reopen ? <Button type="button" variant="outline" disabled={pending || body.trim().length < 10} onClick={() => setConfirm("reopen")}>مشکل همچنان وجود دارد؛ درخواست بازگشایی</Button> : null}
      </div>
      {confirm ? <div role="alert" className="rounded-xl border p-3 text-sm leading-7">متن بالا برای مشتری قابل مشاهده خواهد بود و وضعیت درخواست تغییر می‌کند. ادامه می‌دهید؟<div className="mt-2 flex gap-2"><Button type="button" disabled={pending} onClick={() => void send(confirm)}>تأیید</Button><Button type="button" variant="outline" disabled={pending} onClick={() => setConfirm(null)}>انصراف</Button></div></div> : null}
      </fieldset>
    </form> : query.isSuccess ? <p className="text-xs text-muted-foreground">این گفت‌وگو برای شما فقط خواندنی است.</p> : null}
    </section>
    <section aria-label="سوابق ارتباطات" className="grid gap-4 rounded-2xl border bg-card p-5">
      <h2 className="text-lg font-bold">سوابق ارتباطات</h2>
      <nav aria-label="بخش‌های سوابق ارتباطات" className="flex flex-wrap gap-2">{[{ value: "messages", title: "پیام‌های قبلی" }, { value: "files", title: "پیوست‌های ارسال‌شده" }, { value: "timeline", title: "تاریخچه" }].map(item => <Button key={item.value} aria-pressed={section === item.value} variant={section === item.value ? "default" : "outline"} onClick={() => setSection(item.value as typeof section)}>{item.title}</Button>)}</nav>
      <div className="grid max-h-[34rem] gap-4 overflow-y-auto overscroll-contain pe-1" role="region" aria-label="فهرست سوابق ارتباطات" tabIndex={0}>
      {section === "timeline" ? <div className="grid gap-3"><PortalQueryState query={timeline} />{timeline.data?.data.map(event => <article key={event.id} className="rounded-xl border p-3"><p className="text-xs font-bold text-muted-foreground">{event.authorName || "رویداد سامانه"}</p><p className="whitespace-pre-wrap text-sm leading-7">{event.body}</p><time className="text-xs text-muted-foreground">{new Date(event.createdAt).toLocaleString("fa-IR")}</time></article>)}<div className="flex gap-2"><Button variant="outline" disabled={timelinePage <= 1 || timeline.isFetching} onClick={() => setTimelinePage(value => value - 1)}>قبلی</Button><Button variant="outline" disabled={!timeline.data?.meta.hasNext || timeline.isFetching} onClick={() => setTimelinePage(value => value + 1)}>بعدی</Button></div></div> : <>
        {section === "files" ? <div className="grid gap-2"><p className="text-xs text-muted-foreground">پیوست‌های پیام‌های همین صفحه؛ برای سایر پیام‌ها از صفحه‌بندی زیر استفاده کنید.</p>{query.data?.data.flatMap(message => message.files ?? []).map(file => <Button key={file.id} variant="outline" onClick={() => void download(file)}>{file.name} — دریافت</Button>)}{query.isSuccess && !query.data.data.some(message => message.files?.length) ? <p className="text-sm text-muted-foreground">پیام‌های این صفحه پیوستی ندارند.</p> : null}</div> : <>
          {!internal && query.data ? <div><Button variant="outline" onClick={() => void read()}>ثبت خواندن پیام‌های این صفحه ({query.data.unreadCount.toLocaleString("fa-IR")} خوانده‌نشده)</Button></div> : null}
          {query.data?.data.map(message => <article key={message.id} className={`rounded-xl border p-4 ${message.visibility === "INTERNAL_ONLY" ? "border-[var(--warning)]/40 bg-[var(--warning-light)]" : message.principalType === "INTERNAL" ? "bg-[var(--app-primary-soft)]" : "bg-background"}`}>
            <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>{message.authorName} — {message.visibility === "INTERNAL_ONLY" ? "یادداشت داخلی؛ فقط کاربران داخلی" : message.principalType === "INTERNAL" ? "پاسخ به مشتری" : "پیام مشتری"}</span><time>{new Date(message.createdAt).toLocaleString("fa-IR")}</time></div><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7">{message.body}</p>
            <div className="mt-3 flex flex-wrap gap-2">{message.files?.map(file => <Button key={file.id} size="sm" variant="outline" className="max-w-full" title={file.name} onClick={() => void download(file)}><Download className="size-4 shrink-0" /><span className="truncate">{file.name}</span></Button>)}</div>
          </article>)}
          {query.isSuccess && !query.data.data.length ? <p className="text-sm text-muted-foreground">هنوز پیامی ثبت نشده است.</p> : null}
        </>}
        <div className="sticky bottom-0 flex gap-2 border-t bg-card py-2"><Button variant="outline" disabled={page === 1 || query.isFetching} onClick={() => setPage(value => value - 1)}>قبلی</Button><span className="p-2 text-xs">{page.toLocaleString("fa-IR")}</span><Button variant="outline" disabled={!query.data || page >= query.data.meta.totalPages || query.isFetching} onClick={() => setPage(value => value + 1)}>بعدی</Button></div>
      </>}
      </div>
    </section>
  </div>
}
