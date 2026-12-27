import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { SearchableOptionSelect } from "@/components/shared/SearchableOptionSelect"
import { useQueryScope } from "@/lib/queryScope"
import { getLibraryItems, getProducts, lookupGroups, type LibraryKind } from "@/features/admin/libraries/api/adminLibrariesApi"
import type { FormField } from "./customerRequests.types"

const libraries = [
  ["products", "محصولات"], ["industries", "صنایع"], ["leadSources", "منابع جذب"],
  ["painPoints", "نقاط درد"], ["useCases", "کاربردها"], ["personas", "پرسوناها"],
  ["universities", "دانشگاه‌ها"], ...lookupGroups.map(([key, label]) => [`lookup:${key}`, label]),
]
type Option = { value: string; label: string }
async function loadOptions(library: string): Promise<Option[]> {
  if (library === "products") {
    const options: Option[] = []
    for (let page = 1; page <= 200; page++) {
      const result = await getProducts({ page, limit: 50, active: "true" })
      options.push(...result.data.filter(item => item.isActive).map(item => ({ value: item.id, label: item.name })))
      if (page >= result.meta.totalPages || !result.data.length) return options
    }
    throw new Error("تعداد محصولات بیش از حد قابل دریافت است؛ انتخاب بارگذاری نشد")
  }
  const group = lookupGroups.find(([key]) => library === `lookup:${key}`)?.[0]
  const items = await getLibraryItems(group ? "lookupOptions" : library as LibraryKind, group)
  return items.filter(item => item.isActive).map(item => ({ value: item.id, label: item.label }))
}

export function RequestFieldOptionsEditor({ field, onChange }: { field: FormField; onChange: (patch: Partial<FormField>) => void }) {
  const scope = useQueryScope()
  const [search, setSearch] = useState("")
  const source = field.optionSource ?? "manual"
  const library = source === "manual" ? "" : source
  const query = useQuery({ queryKey: ["request-form-library-options", scope, library], enabled: !!library, queryFn: () => loadOptions(library) })
  const options = field.options ?? []
  const available = query.data ?? []
  const setOptions = (next: Option[]) => onChange({ options: next })
  return <section className="space-y-3 rounded-xl border p-4 sm:col-span-2" aria-label="گزینه‌های قابل انتخاب">
    <h4 className="text-sm font-bold">گزینه‌های قابل انتخاب</h4>
    <label className="grid gap-2 text-sm">منبع گزینه‌ها
      <NativeSelect value={source === "manual" ? "manual" : "library"} onChange={event => { onChange({ optionSource: event.target.value === "manual" ? "manual" : "products" }); setSearch("") }}>
        <option value="manual">ورود دستی</option><option value="library">انتخاب از کتابخانه</option>
      </NativeSelect>
    </label>
    {source !== "manual" ? <>
      <label className="grid gap-2 text-sm">کتابخانه<NativeSelect value={library} onChange={event => { onChange({ optionSource: event.target.value }); setSearch("") }}>{libraries.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</NativeSelect></label>
      <p className="text-xs leading-6 text-muted-foreground">گزینه‌ها به‌صورت کپی ثابت ذخیره می‌شوند؛ تغییر کتابخانه گزینه‌های قبلی را حذف نمی‌کند. حداکثر ۱۰۰ گزینه برای هر فیلد مجاز است.</p>
      <SearchableOptionSelect search={search} onSearchChange={setSearch} onChange={() => {}}
        options={available.filter(item => item.label.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())).map(item => ({ id: item.value, label: item.label }))}
        selectedValues={options.map(item => item.value)}
        onSelectedValuesChange={ids => {
          if (ids.length > 100) return
          setOptions(ids.map(id => options.find(item => item.value === id) ?? available.find(item => item.value === id)!).filter(Boolean))
        }}
        placeholder="جست‌وجو و انتخاب چند مورد" ariaLabel="انتخاب گزینه‌های کتابخانه" loading={query.isFetching} disabled={query.isFetching || query.isError} allowEmpty={false}
      />
      {query.isError ? <p role="alert" className="text-sm text-[var(--destructive-foreground)]">دریافت کتابخانه انجام نشد یا مجوز آن را ندارید.<Button type="button" variant="ghost" onClick={() => void query.refetch()}>تلاش مجدد</Button></p> : null}
      <Button type="button" variant="outline" disabled={!query.isSuccess || !available.length || available.length > 100} onClick={() => setOptions(available)}>استفاده از همهٔ موارد فعال ({available.length.toLocaleString("fa-IR")})</Button>
      {available.length > 100 ? <p className="text-xs text-muted-foreground">این کتابخانه بیش از ۱۰۰ مورد دارد؛ موارد موردنیاز را انتخاب کنید. انتخاب همه به‌صورت ناقص انجام نمی‌شود.</p> : null}
    </> : <Button type="button" variant="outline" disabled={options.length >= 100} onClick={() => setOptions([...options, { value: crypto.randomUUID(), label: "" }])}>افزودن گزینه</Button>}
    <div className="grid gap-2">
      {options.map((option, index) => <div key={option.value} className="flex items-center gap-2 rounded-lg border bg-muted/20 p-2">
        {source === "manual" ? <Input aria-label={`عنوان گزینه ${index + 1}`} maxLength={160} value={option.label} onChange={event => setOptions(options.map((item, i) => i === index ? { ...item, label: event.target.value } : item))} /> : <span className="min-w-0 flex-1 break-words text-sm">{option.label}</span>}
        <Button type="button" variant="ghost" aria-label={`حذف گزینه ${option.label || index + 1}`} onClick={() => setOptions(options.filter((_, i) => i !== index))}>حذف</Button>
      </div>)}
    </div>
    {!options.length ? <p className="text-xs text-muted-foreground">هنوز گزینه‌ای اضافه نشده است.</p> : null}
    {options.some(item => !item.label.trim()) ? <p role="alert" className="text-xs text-[var(--destructive-foreground)]">قبل از ذخیره، عنوان همهٔ گزینه‌ها را تکمیل کنید.</p> : null}
    <p className="text-xs text-muted-foreground">{options.length.toLocaleString("fa-IR")} گزینه؛ تعداد انتخاب مشتری را نوع فیلد (انتخاب تکی یا چندگانه) تعیین می‌کند.</p>
  </section>
}
