import { useState } from "react"
import { AlertCircle, Boxes, Loader2, Save, X } from "lucide-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { api } from "@/lib/api"
import { unwrapApiResponse } from "@/lib/apiResponse"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@workspace/ui/components/dialog"
import type { Product } from "../api/adminLibrariesApi"

type Inventory = { available: string | number; reserved: string | number }
export function ProductInventory({ product, canManage }: { product: Product; canManage: boolean }) {
  const [open, setOpen] = useState(false)
  const [available, setAvailable] = useState("")
  const [reason, setReason] = useState("")
  const client = useQueryClient()
  const inventory = useQuery({
    queryKey: ["product-inventory", product.id], enabled: open,
    queryFn: async () => {
      const response = await api.get(`/product-catalog/${product.id}/inventory`)
      return unwrapApiResponse<Inventory>(response.data)
    },
  })
  const save = useMutation({
    mutationFn: async () => {
      const value = Number(available)
      if (available.trim() === "" || !Number.isFinite(value) || value < 0 || !reason.trim() || !inventory.data) throw new Error("مقدار معتبر و علت اصلاح را وارد کنید")
      await api.patch(`/product-catalog/${product.id}/inventory`, { available: value, expectedAvailable: Number(inventory.data.available), reason: reason.trim() })
    },
    onSuccess: async () => {
      await client.invalidateQueries()
      toast.success("موجودی انبار به‌روزرسانی شد")
      setOpen(false)
    },
    onError: () => { toast.error("اصلاح موجودی انجام نشد؛ موجودی را تازه‌سازی و مقدار و علت را بررسی کنید"); void inventory.refetch() },
  })
  const validAmount = available.trim() !== "" && Number.isFinite(Number(available)) && Number(available) >= 0
  const difference = inventory.data && validAmount ? Number(available) - Number(inventory.data.available) : null
  const format = (value: number | string) => Number(value).toLocaleString("fa-IR")
  const changeOpen = (next: boolean) => { if (!save.isPending) setOpen(next) }
  return <div className="flex items-center justify-between gap-3 px-3 pb-3 text-sm">
    <span>موجودی قابل تخصیص: {Number(product.availableStock ?? 0).toLocaleString("fa-IR")}</span>
    <Button variant="outline" onClick={() => { setAvailable(""); setReason(""); setOpen(true) }}>اطلاعات انبار</Button>
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent dir="rtl" showCloseButton={false} className="max-h-[90dvh] w-[calc(100%-2rem)] gap-0 overflow-y-auto rounded-[24px] p-0 sm:max-w-[560px]">
        <DialogHeader className="border-b border-[var(--app-divider)] p-5 text-start sm:p-6 sm:text-start">
          <div className="flex items-start gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--app-primary-soft)] text-[var(--app-primary)]"><Boxes className="size-5" aria-hidden="true" /></div>
            <div className="min-w-0 flex-1">
              <DialogTitle className="break-words text-base leading-7">انبار {product.name}</DialogTitle>
              <DialogDescription className="mt-1 text-xs leading-6">مشاهده موجودی و ثبت اصلاحات انبار</DialogDescription>
            </div>
            <Button type="button" variant="ghost" size="icon" className="shrink-0 rounded-xl" aria-label="بستن" disabled={save.isPending} onClick={() => changeOpen(false)}><X className="size-4" /></Button>
          </div>
        </DialogHeader>
        {inventory.isPending ? <div role="status" className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" />در حال دریافت موجودی…</div> : inventory.isError ? <div className="grid justify-items-center gap-3 p-8"><p className="text-sm">دریافت اطلاعات انبار انجام نشد.</p><Button variant="outline" onClick={() => void inventory.refetch()}>تلاش مجدد</Button></div> : inventory.data ? <form onSubmit={(event) => { event.preventDefault(); if (canManage && validAmount && reason.trim().length >= 3) save.mutate() }}>
          <div className="space-y-5 p-5 sm:p-6">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {[
                { label: "قابل تخصیص", value: inventory.data.available, primary: true },
                { label: "رزروشده", value: inventory.data.reserved, primary: false },
                { label: "جمع موجودی", value: Number(inventory.data.available) + Number(inventory.data.reserved), primary: false },
              ].map((stat) => <div key={stat.label} className={`min-w-0 rounded-2xl border p-3 text-center ${stat.primary ? "border-[var(--app-primary)]/25 bg-[var(--app-primary-soft)]" : "border-[var(--app-divider)] bg-[var(--app-background)]/50"}`}>
                <p className="text-[11px] leading-5 text-muted-foreground">{stat.label}</p>
                <p className={`mt-2 break-words text-xl font-bold tabular-nums ${stat.primary ? "text-[var(--app-primary)]" : "text-[var(--app-heading)]"}`}>{format(stat.value)}</p>
              </div>)}
            </div>
            {canManage ? <>
              <div className="flex items-start gap-2 rounded-xl bg-[var(--app-background)]/60 p-3 text-xs leading-6 text-muted-foreground"><AlertCircle className="mt-1 size-4 shrink-0" aria-hidden="true" /><p>مقدار جدید جایگزین موجودی قابل تخصیص می‌شود؛ رزروهای ثبت‌شده تغییری نمی‌کنند.</p></div>
              <div className="space-y-2">
                <label htmlFor={`inventory-amount-${product.id}`} className="block text-sm font-medium">موجودی قابل تخصیص جدید <span className="text-[var(--destructive-foreground)]">*</span></label>
                <Input id={`inventory-amount-${product.id}`} type="number" dir="ltr" inputMode="decimal" min="0" step="1" required disabled={save.isPending} value={available} placeholder={String(inventory.data.available)} onChange={(event) => setAvailable(event.target.value)} className="h-11 rounded-xl text-start tabular-nums" aria-describedby={`inventory-difference-${product.id}`} />
                <p id={`inventory-difference-${product.id}`} aria-live="polite" className="min-h-5 text-xs leading-5 text-muted-foreground">{difference === null ? "مقدار نهایی موجودی را وارد کنید، نه میزان افزایش یا کاهش." : difference === 0 ? "موجودی تغییری نخواهد کرد." : `${difference > 0 ? "افزایش" : "کاهش"} ${format(Math.abs(difference))} نسبت به موجودی فعلی`}</p>
              </div>
              <div className="space-y-2">
                <label htmlFor={`inventory-reason-${product.id}`} className="block text-sm font-medium">علت اصلاح <span className="text-[var(--destructive-foreground)]">*</span></label>
                <textarea id={`inventory-reason-${product.id}`} required minLength={3} maxLength={1000} rows={3} disabled={save.isPending} value={reason} placeholder="مثلاً: ورود محموله جدید یا اصلاح پس از شمارش انبار" onChange={(event) => setReason(event.target.value)} className="w-full resize-y rounded-xl border border-input bg-transparent px-3 py-2 text-sm leading-6 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50" />
              </div>
            </> : null}
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t border-[var(--app-divider)] bg-[var(--app-background)]/40 p-4 sm:px-6">
            <Button type="button" variant="outline" className="rounded-xl" disabled={save.isPending} onClick={() => changeOpen(false)}>{canManage ? "انصراف" : "بستن"}</Button>
            {canManage ? <Button type="submit" className="rounded-xl" disabled={save.isPending || inventory.isFetching || !validAmount || reason.trim().length < 3 || difference === 0}>{save.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}ثبت اصلاح موجودی</Button> : null}
          </div>
        </form> : null}
      </DialogContent>
    </Dialog>
  </div>
}
