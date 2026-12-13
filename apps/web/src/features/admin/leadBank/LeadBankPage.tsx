import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { ArrowLeftRight, Building2, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { PageHero } from "@/components/shared/PageHero"
import { PaginationControls } from "@/components/shared/PaginationControls"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { useAuthStore } from "@/store/authStore"
import { leadBankApi, normalizeLeadCompanyName, normalizeLeadNationalId, type BankLead } from "./leadBankApi"
import { LeadAssignment, type LeadAssignmentValue } from "./LeadAssignment"

const errorToast = (error: unknown) => toast.error(getApiErrorMessage(error, "عملیات ناموفق بود؛ دوباره تلاش کنید"))

function LeadForm({ row, onClose, onSaved }: { row?: BankLead; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(row?.legalName ?? "")
  const [nationalId, setNationalId] = useState(row?.nationalId ?? "")
  const [industryId, setIndustryId] = useState(row?.industryId ?? "")
  const industries = useQuery({ queryKey: ["lead-bank-industries"], queryFn: () => leadBankApi.industries() })
  const save = useMutation({ mutationFn: () => leadBankApi.save({ legalName: name.trim(), nationalId: normalizeLeadNationalId(nationalId) || null, industryId }, row), onSuccess: onSaved, onError: errorToast })
  return <ResponsiveModal open onClose={() => !save.isPending && onClose()} title={row ? "ویرایش سرنخ" : "سرنخ جدید"} icon={Building2}>
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); save.mutate() }}>
      <label className="block space-y-2"><span>نام شرکت</span><Input required maxLength={300} value={name} onChange={e => setName(e.target.value)} /></label>
      <label className="block space-y-2"><span>{row ? "شناسه ملی" : "شناسه ملی (الزامی)"}</span><Input required={!row} dir="ltr" inputMode="numeric" value={nationalId} onChange={e => setNationalId(e.target.value)} /></label>
      <label className="block space-y-2"><span>صنعت</span><NativeSelect required value={industryId} onChange={e => setIndustryId(e.target.value)}><option value="">انتخاب صنعت</option>{industries.data?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</NativeSelect></label>
      {industries.isError && <p role="alert">دریافت صنایع ناموفق بود. <Button type="button" variant="outline" onClick={() => void industries.refetch()}>تلاش مجدد</Button></p>}
      <div className="flex gap-2"><Button disabled={save.isPending || !industryId || !name.trim() || (!row && !nationalId.trim()) || (!!nationalId.trim() && !/^\d{11}$/.test(normalizeLeadNationalId(nationalId)))} type="submit">ذخیره</Button><Button disabled={save.isPending} type="button" variant="outline" onClick={onClose}>انصراف</Button></div>
    </form>
  </ResponsiveModal>
}

function ConvertForm({ row, onClose, onSaved }: { row: BankLead; onClose: () => void; onSaved: () => void }) {
  const [nationalId, setNationalId] = useState(row.nationalId ?? "")
  const currentUser = useAuthStore(s => s.user)
  const [assignment, setAssignment] = useState<LeadAssignmentValue>({ scope: "SELF" })
  const ownerId = assignment.scope === "SELF" ? currentUser?.id ?? "" : assignment.assignee?.id ?? ""
  const assignmentValid = !!ownerId && (assignment.scope !== "TEAM" || !!assignment.team)
  const [industryId, setIndustryId] = useState(row.industryId)
  const [acceptedName, setAcceptedName] = useState<string | null>(null)
  const normalized = normalizeLeadNationalId(nationalId)
  const industries = useQuery({ queryKey: ["lead-bank-industries"], queryFn: () => leadBankApi.industries() })
  const lookup = useMutation({ mutationFn: (id: string) => leadBankApi.lookup(row.id, id), onError: errorToast })
  const conversion = useMutation({ mutationFn: () => leadBankApi.convert(row, { nationalId: normalized, ownerId, industryId, assignmentScope: assignment.scope, ...(assignment.scope === "TEAM" ? { teamId: assignment.team?.id } : {}), acceptedRegistryLegalName: lookup.data?.legalName }), onSuccess: () => { toast.success("شرکت به مسئول انتخاب‌شده واگذار شد"); onSaved() }, onError: errorToast })
  const verified = !!lookup.data?.legalName && lookup.variables === normalized && lookup.data.nationalId === normalized && !lookup.isPending
  const nameMismatch = verified && normalizeLeadCompanyName(lookup.data!.legalName!) !== normalizeLeadCompanyName(row.legalName)
  const nameConfirmed = !nameMismatch || acceptedName === lookup.data?.legalName
  const cancelLookup = () => { setAcceptedName(null); lookup.reset() }
  return <><ResponsiveModal open onClose={() => !conversion.isPending && onClose()} title="انتقال به پایپلاین" description={verified && nameConfirmed ? lookup.data?.legalName : row.legalName} icon={ArrowLeftRight}>
    <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (verified && nameConfirmed && assignmentValid && industryId) conversion.mutate() }}>
      <p className="text-sm text-muted-foreground">{row.sourceCompanyId
        ? "پس از انتقال، همان پرونده به مسئول انتخابی واگذار می‌شود."
        : "پس از استعلام موفق، شرکت با نام و اطلاعات ثبتی ساخته و به مالک انتخابی تخصیص داده می‌شود. فرصت فروش خودکار ایجاد نمی‌شود."}</p>
      <label className="block space-y-2"><span>شناسه ملی الزامی</span><Input disabled={conversion.isPending} dir="ltr" inputMode="numeric" required value={nationalId} onChange={e => { setNationalId(e.target.value); cancelLookup() }} /></label>
      <Button type="button" variant="outline" disabled={!/^\d{11}$/.test(normalized) || lookup.isPending || conversion.isPending} onClick={() => { setAcceptedName(null); lookup.mutate(normalized) }}><Search className="size-4" />{lookup.isPending ? "در حال استعلام…" : "استعلام شناسه ملی"}</Button>
      {verified && <div role="status" className="rounded-xl border p-3 text-sm space-y-1"><p className="font-semibold">{lookup.data?.legalName}</p><p>{lookup.data?.registrationNumber} · {lookup.data?.headOfficeCity}</p>{nameMismatch && nameConfirmed && <p>جایگزینی نام تأیید شد؛ تغییر نام با ثبت نهایی انتقال ذخیره می‌شود.</p>}</div>}
      <LeadAssignment value={assignment} onChange={setAssignment} disabled={conversion.isPending} />
      <label className="block space-y-2"><span>صنعت</span><NativeSelect required disabled={conversion.isPending} value={industryId} onChange={e => setIndustryId(e.target.value)}><option value="">انتخاب صنعت</option>{industries.data?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</NativeSelect></label>
      {industries.isError && <p role="alert">دریافت صنایع ناموفق بود. <Button type="button" variant="outline" onClick={() => void industries.refetch()}>تلاش مجدد</Button></p>}
      <div className="flex gap-2"><Button type="submit" disabled={!verified || !nameConfirmed || !assignmentValid || !industryId || conversion.isPending}>تأیید و انتقال</Button><Button disabled={conversion.isPending} variant="outline" type="button" onClick={onClose}>انصراف</Button></div>
    </form>
  </ResponsiveModal>
  {nameMismatch && !nameConfirmed && <ResponsiveModal open onClose={cancelLookup} title="تأیید جایگزینی نام شرکت" size="sm">
    <div className="space-y-4">
      <p>نام ثبتی با نام سرنخ متفاوت است. آیا نام سرنخ با نام ثبتی جایگزین شود؟</p>
      <div className="rounded-xl border p-3 space-y-2"><p>نام فعلی: <strong>{row.legalName}</strong></p><p>نام ثبتی: <strong>{lookup.data?.legalName}</strong></p><p dir="ltr">{normalized}</p></div>
      <p className="text-sm text-muted-foreground">پذیرش، مجوز استفاده از نام ثبتی در انتقال است؛ ذخیره فقط با «تأیید و انتقال» انجام می‌شود.</p>
      <div className="flex flex-wrap gap-2"><Button type="button" onClick={() => setAcceptedName(lookup.data!.legalName!)}>تأیید جایگزینی نام</Button><Button type="button" variant="outline" onClick={cancelLookup}>لغو استعلام</Button></div>
    </div>
  </ResponsiveModal>}</>
}

export function LeadBankPage() {
  const user = useAuthStore(s => s.user)
  const permissions = user?.permissions ?? []
  const canView = permissions.includes("library:lead-bank:view")
  const canManage = permissions.includes("library:lead-bank:manage")
  const canConvert = permissions.includes("library:lead-bank:convert")
  const canViewCompany = permissions.includes("company:view")
  const [search, setSearch] = useState("")
  const debouncedSearch = useDebouncedValue(search, 300)
  const [industryId, setIndustryId] = useState("")
  const [status, setStatus] = useState("READY")
  const [page, setPage] = useState(1)
  const [edit, setEdit] = useState<BankLead | "new" | null>(null)
  const [convert, setConvert] = useState<BankLead | null>(null)
  const [deleting, setDeleting] = useState<BankLead | null>(null)
  const client = useQueryClient()
  const query = useQuery({ queryKey: ["lead-bank", page, debouncedSearch, industryId, status], queryFn: () => leadBankApi.list({ page, search: debouncedSearch, industryId: industryId || undefined, status }), enabled: canView })
  const industries = useQuery({ queryKey: ["lead-bank-industries"], queryFn: () => leadBankApi.industries(), enabled: canView })
  const saved = () => { setEdit(null); setConvert(null); setDeleting(null); setPage(1); void client.invalidateQueries({ queryKey: ["lead-bank"] }); void client.invalidateQueries({ queryKey: ["companies"] }) }
  const remove = useMutation({ mutationFn: (row: BankLead) => leadBankApi.remove(row), onSuccess: saved, onError: errorToast })
  if (!canView) return <p role="alert" className="p-6">مجوز مشاهده بانک سرنخ‌ها را ندارید.</p>
  return <div dir="rtl" className="space-y-4">
    <PageHero title="لیست سرنخ‌ها" description="سرنخ‌های خام و شرکت‌های نیازمند اقدام" backFallback="/admin/libraries" onRefresh={() => query.refetch()} primaryAction={canManage ? { label: "سرنخ جدید", icon: Plus, onClick: () => setEdit("new") } : undefined} />
    <div className="flex flex-wrap gap-3 rounded-xl border p-3">
      <Input aria-label="جستجوی نام یا شناسه ملی" className="max-w-sm" placeholder="نام شرکت یا شناسه ملی" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} />
      <NativeSelect aria-label="فیلتر صنعت" value={industryId} onChange={e => { setIndustryId(e.target.value); setPage(1) }}><option value="">همه صنایع</option>{industries.data?.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</NativeSelect>
      <NativeSelect aria-label="وضعیت سرنخ" value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}><option value="READY">آماده تخصیص</option><option value="CONVERTED">منتقل‌شده</option></NativeSelect>
    </div>
    {query.isLoading && <p role="status">در حال دریافت سرنخ‌ها…</p>}
    {query.isError && <div role="alert">{getApiErrorMessage(query.error, "دریافت سرنخ‌ها ناموفق بود")} <Button variant="outline" onClick={() => void query.refetch()}>تلاش مجدد</Button></div>}
    {query.data && <>
      <div className="overflow-x-auto rounded-xl border"><table className="w-full text-right text-sm"><thead className="bg-muted"><tr><th className="p-3">نام شرکت</th><th className="p-3">شناسه ملی</th><th className="p-3">صنعت</th><th className="p-3">عملیات</th></tr></thead><tbody>
        {query.data.data.map(row => <tr key={row.id} className="border-t"><td className="p-3 font-medium">{row.legalName}</td><td dir="ltr" className="p-3 text-right">{row.nationalId || "ثبت نشده"}</td><td className="p-3">{row.industry.name}</td><td className="p-3"><div className="flex items-center gap-1 whitespace-nowrap">
          {row.status === "READY" ? <>
            {row.sourceCompanyId && (canViewCompany ? <Link className="text-primary underline" to={`/companies/${row.sourceCompanyId}`}>مشاهده شرکت</Link> : <span>شرکت ثبت‌شده</span>)}
            {canManage && <><Button size="sm" variant="ghost" onClick={() => setEdit(row)} aria-label={`ویرایش ${row.legalName}`}><Pencil className="size-4" /></Button><Button size="sm" variant="ghost" onClick={() => setDeleting(row)} aria-label={`حذف ${row.legalName}`}><Trash2 className="size-4" /></Button></>}
            {canConvert && <Button size="sm" variant="outline" onClick={() => setConvert(row)}><ArrowLeftRight className="size-4" />انتقال به پایپلاین</Button>}
          </> : canViewCompany && row.companyId ? <Link className="text-primary underline" to={`/companies/${row.companyId}`}>مشاهده شرکت</Link> : <span>منتقل‌شده</span>}
        </div></td></tr>)}
        {!query.data.data.length && <tr><td colSpan={4} className="p-8 text-center text-muted-foreground">سرنخی پیدا نشد.</td></tr>}
      </tbody></table></div>
      <PaginationControls page={page} pageCount={query.data.meta.totalPages} onPageChange={setPage} pageSize={20} total={query.data.meta.total} disabled={query.isFetching} />
    </>}
    {edit && <LeadForm key={edit === "new" ? "new" : edit.id} row={edit === "new" ? undefined : edit} onClose={() => setEdit(null)} onSaved={saved} />}
    {convert && <ConvertForm key={convert.id} row={convert} onClose={() => setConvert(null)} onSaved={saved} />}
    {deleting && <ResponsiveModal open onClose={() => !remove.isPending && setDeleting(null)} title="حذف سرنخ" size="sm"><p className="mb-4">سرنخ «{deleting.legalName}» حذف شود؟ {deleting.sourceCompanyId ? "شرکت دوباره در فهرست شرکت‌ها نمایش داده می‌شود." : "این عملیات شرکت‌های فروش را تغییر نمی‌دهد."}</p><div className="flex gap-2"><Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(deleting)}>حذف سرنخ</Button><Button variant="outline" disabled={remove.isPending} onClick={() => setDeleting(null)}>انصراف</Button></div></ResponsiveModal>}
  </div>
}
