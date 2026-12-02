import { useState } from "react"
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
  return <div className="flex items-center justify-between gap-3 px-3 pb-3 text-sm">
    <span>موجودی قابل تخصیص: {Number(product.availableStock ?? 0).toLocaleString("fa-IR")}</span>
    <Button variant="outline" onClick={() => { setAvailable(""); setReason(""); setOpen(true) }}>اطلاعات انبار</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle>انبار {product.name}</DialogTitle><DialogDescription>اصلاح موجودی قابل تخصیص، رزروهای ثبت‌شده را تغییر نمی‌دهد.</DialogDescription></DialogHeader>
        {inventory.isPending ? <p>در حال دریافت…</p> : inventory.isError ? <Button onClick={() => void inventory.refetch()}>تلاش مجدد</Button> : inventory.data ? <>
          <p>قابل تخصیص: {Number(inventory.data.available).toLocaleString("fa-IR")} — رزروشده: {Number(inventory.data.reserved).toLocaleString("fa-IR")}</p>
          <p>جمع موجودی انبار: {(Number(inventory.data.available) + Number(inventory.data.reserved)).toLocaleString("fa-IR")}</p>
          {canManage ? <>
            <label>موجودی قابل تخصیص جدید<Input type="number" min="0" step="0.01" value={available} onChange={(event) => setAvailable(event.target.value)} /></label>
            <label>علت اصلاح<Input value={reason} onChange={(event) => setReason(event.target.value)} /></label>
            <Button disabled={save.isPending || inventory.isFetching} onClick={() => save.mutate()}>ثبت اصلاح موجودی</Button>
          </> : null}
        </> : null}
      </DialogContent>
    </Dialog>
  </div>
}
