import {
  EntityCard,
  type EntityBadgeDescriptor,
  type EntityMetadataDescriptor,
} from "@/components/shared/EntityCard"
import type { EntityAction } from "@/components/shared/EntityRowActions"
import { EntityListPage } from "@/components/shared/EntityListPage"
import { EmptyState } from "@/components/shared/EmptyState"
import { useSaveProduct, useToggleProduct } from "../hooks/useLibraries"
import { ProductInventory } from "./ProductInventory"
import { DataTableToolbar } from "@/components/shared/DataTableToolbar"
import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { applyServerFieldErrors } from "@/lib/formErrors"
import { FormActions } from "@/components/shared/FormActions"
import { useLibraryItems, useProducts } from "../hooks/useLibraries"
import { useListQueryState, enumParam } from "@/lib/listQuery"
import { QueryContent } from "@/components/shared/QueryContent"
import { useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { canViewFinancials } from "@/lib/permissions"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import {
  BookOpen,
  Boxes,
  BriefcaseBusiness,
  Building2,
  CircleCheckBig,
  CircleOff,
  ClipboardPenLine,
  Code2,
  GraduationCap,
  Globe2,
  HeartPulse,
  ShoppingBag,
  LibraryBig,
  Package,
  Pencil,
  Plus,
  Settings2,
  Sparkles,
  Tag,
  Trash2,
  UserRound,
} from "lucide-react"
import { useAuthStore } from "@/store/authStore"
import { uiText } from "@/config/uiText"
import { getApiErrorMessage } from "@/lib/apiResponse"
import { PageHero } from "@/components/shared/PageHero"
import { MetricCard } from "@/components/shared/MetricCard"
import { PaginationControls } from "@/components/shared/PaginationControls"
import { ResponsiveModal } from "@/components/shared/ResponsiveModal"
import { Button } from "@workspace/ui/components/button"
import { Checkbox } from "@workspace/ui/components/checkbox"
import { Input } from "@workspace/ui/components/input"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { Textarea } from "@workspace/ui/components/textarea"
import {
  lookupGroups,
  removeLibraryItem,
  saveLibraryItem,
  type LibraryItem,
  type LibraryKind,
  type LibraryPayload,
  type LookupGroup,
  type Product,
  type ProductPayload,
  type ProductType,
} from "../api/adminLibrariesApi"

type Section = {
  id: string
  kind: LibraryKind | "products"
  group?: LookupGroup
  label: string
  description: string
  icon: typeof BookOpen
  view: string
  manage: string
}
const sections: Section[] = [
  {
    id: "industries",
    kind: "industries",
    label: "صنایع",
    description: "طبقه‌بندی شرکت‌ها و بازارها",
    icon: Building2,
    view: "library:industry:view",
    manage: "library:industry:manage",
  },
  {
    id: "leadSources",
    kind: "leadSources",
    label: "منابع جذب",
    description: "کانال‌های ورود سرنخ و شرکت",
    icon: Sparkles,
    view: "library:lead-source:view",
    manage: "library:lead-source:manage",
  },
  {
    id: "painPoints",
    kind: "painPoints",
    label: "نقاط درد",
    description: "مسائل و نیازهای مشتریان",
    icon: HeartPulse,
    view: "library:pain-point:view",
    manage: "library:pain-point:manage",
  },
  {
    id: "useCases",
    kind: "useCases",
    label: "کاربردها",
    description: "سناریوهای کاربرد محصول",
    icon: BriefcaseBusiness,
    view: "library:use-case:view",
    manage: "library:use-case:manage",
  },
  {
    id: "personas",
    kind: "personas",
    label: "پرسوناها",
    description: "الگوهای نقش و پیشنهاد فروش",
    icon: UserRound,
    view: "library:persona:view",
    manage: "library:persona:manage",
  },
  ...lookupGroups.map(([group, label]) => ({
    id: `lookup:${group}`,
    kind: "lookupOptions" as const,
    group,
    label: group === "teams" ? "گزینه‌های تیم" : label,
    description:
      group === "teams"
        ? "گزینه‌های تیم در فرم‌های پایه"
        : `مدیریت گزینه‌های ${label}`,
    icon: Settings2,
    view: "lookup:view",
    manage: "lookup:manage",
  })),
  {
    id: "universities",
    kind: "universities",
    label: "دانشگاه‌ها",
    description: "مراجع سوابق تحصیلی افراد",
    icon: GraduationCap,
    view: "library:university:view",
    manage: "library:university:manage",
  },
  {
    id: "products",
    kind: "products",
    label: "محصولات",
    description: "کاتالوگ، قیمت و کانال فروش",
    icon: Package,
    view: "product:view",
    manage: "product:manage",
  },
]
const linkedSections = [
  {
    id: "lead-bank",
    label: "لیست سرنخ‌ها",
    description: "بانک سرنخ‌های خام، استعلام و تخصیص به فروش",
    icon: Building2,
    view: "library:lead-bank:view",
    manage: "library:lead-bank:manage",
    href: "/admin/libraries/leads",
  },
  {
    id: "customer-request-types",
    label: "انواع درخواست مشتری",
    description: "فرم‌ها، دسترس‌پذیری و فرایند ثبت درخواست مشتریان",
    icon: ClipboardPenLine,
    view: "customer-request-type:view",
    manage: "customer-request-type:manage",
    href: "/admin/customer-request-types",
  },
] as const
const inputClass = "h-11 rounded-xl"
const fa = (n: number) => new Intl.NumberFormat("fa-IR").format(n)
const money = (value: string | number | null | undefined) =>
  value == null
    ? uiText.common.notAvailable
    : `${new Intl.NumberFormat("fa-IR").format(Number(value || 0))} ریال`
const safeExternalUrl = (value?: string | null) => {
  if (!value) return undefined
  try {
    const url = new URL(value)
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : undefined
  } catch {
    return undefined
  }
}

function LibraryForm({
  section,
  group,
  item,
  onClose,
}: {
  section: Section
  group?: LookupGroup
  item?: LibraryItem
  onClose: () => void
}) {
  const client = useQueryClient()
  const kind = section.kind as LibraryKind
  const [form, setForm] = useState<LibraryPayload>({
    primary: item?.label ?? "",
    code: item?.code ?? "",
    description: item?.description ?? "",
    category: item?.category ?? "",
    sortOrder: item?.sortOrder ?? 0,
    isActive: item?.isActive ?? true,
    defaultPainPoint: item?.defaultPainPoint ?? "",
    defaultUseCase: item?.defaultUseCase ?? "",
  })
  const coded = kind === "leadSources" || kind === "lookupOptions"
  const categorized = kind === "painPoints" || kind === "useCases"
  const persona = kind === "personas"
  const university = kind === "universities"
  const mutation = useMutation({
    mutationFn: () =>
      saveLibraryItem(
        kind,
        { ...form, primary: form.primary.trim(), code: form.code?.trim() },
        group,
        item?.id
      ),
    onSuccess: async () => {
      toast.success(item ? "آیتم ویرایش شد." : "آیتم جدید اضافه شد.")
      await client.invalidateQueries({ queryKey: ["admin-library"] })
      if (group === "activity-types")
        await client.invalidateQueries({ queryKey: ["activities"] })
      onClose()
    },
    onError: (error) =>
      toast.error(getApiErrorMessage(error, "ذخیره آیتم انجام نشد.")),
  })
  const label = university
    ? "نام دانشگاه"
    : persona
      ? "الگوی عنوان شغلی"
      : kind === "lookupOptions"
        ? "عنوان نمایشی"
        : "عنوان"
  return (
    <ResponsiveModal
      open
      onClose={onClose}
      title={item ? `ویرایش ${section.label}` : `افزودن به ${section.label}`}
      description="اطلاعات این بخش در فرم‌های مختلف CRM استفاده می‌شود."
      icon={section.icon}
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          mutation.mutate()
        }}
      >
        <label className="grid gap-2 text-sm font-bold">
          {label}
          <Input
            autoFocus
            className={inputClass}
            value={form.primary}
            onChange={(e) => setForm({ ...form, primary: e.target.value })}
          />
        </label>
        {coded || university ? (
          <label className="grid gap-2 text-sm font-bold">
            کد {coded ? "*" : ""}
            <Input
              className={inputClass}
              dir="ltr"
              value={form.code}
              disabled={group === "activity-types" && Boolean(item)}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
            />
          </label>
        ) : null}
        {categorized ? (
          <label className="grid gap-2 text-sm font-bold">
            دسته‌بندی
            <Input
              className={inputClass}
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </label>
        ) : null}
        {persona ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-bold">
              نقطه درد پیش‌فرض
              <Input
                className={inputClass}
                value={form.defaultPainPoint}
                onChange={(e) =>
                  setForm({ ...form, defaultPainPoint: e.target.value })
                }
              />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              کاربرد پیش‌فرض
              <Input
                className={inputClass}
                value={form.defaultUseCase}
                onChange={(e) =>
                  setForm({ ...form, defaultUseCase: e.target.value })
                }
              />
            </label>
          </div>
        ) : null}
        <label className="grid gap-2 text-sm font-bold">
          {persona ? "یادداشت" : "توضیحات"}
          <Textarea
            className="min-h-28"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </label>
        {coded ? (
          <label className="grid gap-2 text-sm font-bold">
            ترتیب نمایش
            <Input
              type="number"
              className={inputClass}
              value={form.sortOrder}
              onChange={(e) =>
                setForm({ ...form, sortOrder: Number(e.target.value) })
              }
            />
          </label>
        ) : null}
        {coded || university ? (
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
            />
            آیتم فعال باشد
          </label>
        ) : null}
        <div className="flex justify-end gap-2 border-t border-[var(--app-divider)] pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            انصراف
          </Button>
          <Button
            type="submit"
            disabled={
              mutation.isPending ||
              !form.primary.trim() ||
              (coded && !form.code?.trim())
            }
          >
            {mutation.isPending ? "در حال ذخیره..." : "ذخیره"}
          </Button>
        </div>
      </form>
    </ResponsiveModal>
  )
}

type ProductFormValues = Omit<ProductPayload, "type"> & {
  type: ProductType | ""
}
const productFormSchema = z.object({
  type: z
    .enum(["", "HARDWARE", "SOFTWARE"])
    .refine(Boolean, uiText.products.chooseType),
  code: z.string().trim().min(1, uiText.common.forms.required),
  name: z.string().trim().min(1, uiText.common.forms.required),
  digikalaCode: z.string().nullable().optional(),
  digikalaUrl: z
    .string()
    .refine(
      (value) => !value || Boolean(safeExternalUrl(value)),
      uiText.common.invalidWebUrl
    )
    .nullable()
    .optional(),
  description: z.string().optional(),
  category: z.string().optional(),
  unit: z.string().optional(),
  pricingCurrency: z.enum(["IRR", "USD"]),
  inPersonInputPrice: z.string(),
  digikalaInputPrice: z.string(),
  websiteInputPrice: z.string(),
  inPersonProfitPercent: z.string().optional(),
  digikalaProfitPercent: z.string().optional(),
  websiteProfitPercent: z.string().optional(),
  isActive: z.boolean(),
  sortOrder: z.number(),
})
function ProductForm({
  item,
  onClose,
}: {
  item?: Product
  onClose: () => void
}) {
  const {
    control,
    register,
    setValue,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      type: item?.type ?? "",
      code: item?.code ?? "",
      digikalaCode: item?.digikalaCode ?? "",
      digikalaUrl: item?.digikalaUrl ?? "",
      name: item?.name ?? "",
      description: item?.description ?? "",
      category: item?.category ?? "",
      unit: item?.unit ?? "",
      pricingCurrency: item?.pricingCurrency ?? "IRR",
      inPersonInputPrice: String(item?.inPersonInputPrice ?? ""),
      digikalaInputPrice: String(item?.digikalaInputPrice ?? ""),
      websiteInputPrice: String(item?.websiteInputPrice ?? ""),
      inPersonProfitPercent: String(item?.inPersonProfitPercent ?? ""),
      digikalaProfitPercent: String(item?.digikalaProfitPercent ?? ""),
      websiteProfitPercent: String(item?.websiteProfitPercent ?? ""),
      isActive: item?.isActive ?? true,
      sortOrder: item?.sortOrder ?? 0,
    },
  })
  const form = useWatch({ control }) as ProductFormValues
  const setForm = (values: ProductFormValues) =>
    Object.entries(values).forEach(([key, value]) =>
      setValue(key as keyof ProductFormValues, value, { shouldDirty: true })
    )
  const mutation = useSaveProduct()
  async function submitProduct() {
    if (!form.type) return
    clearErrors()
    try {
      await mutation.mutateAsync({
        payload: {
          ...form,
          type: form.type,
          inPersonInputPrice: form.inPersonInputPrice || "0",
          digikalaInputPrice: form.digikalaInputPrice || "0",
          websiteInputPrice: form.websiteInputPrice || "0",
          inPersonProfitPercent:
            form.pricingCurrency === "USD"
              ? form.inPersonProfitPercent || "0"
              : undefined,
          digikalaProfitPercent:
            form.pricingCurrency === "USD"
              ? form.digikalaProfitPercent || "0"
              : undefined,
          websiteProfitPercent:
            form.pricingCurrency === "USD"
              ? form.websiteProfitPercent || "0"
              : undefined,
        },
        id: item?.id,
      })
      toast.success(item ? "محصول ویرایش شد." : "محصول ایجاد شد.")
      onClose()
    } catch (error) {
      applyServerFieldErrors(
        error,
        setError,
        Object.keys(productFormSchema.shape) as (keyof ProductFormValues)[]
      )
      toast.error(getApiErrorMessage(error, "ذخیره محصول انجام نشد."))
    }
  }
  const field = (label: string, key: keyof ProductPayload, type = "text") => (
    <label className="grid gap-2 text-sm font-bold">
      {label}
      <Input
        {...register(key)}
        aria-invalid={Boolean(errors[key])}
        type={type}
        className={inputClass}
        value={String(form[key] ?? "")}
        onChange={(e) =>
          setValue(
            key,
            key === "sortOrder" ? Number(e.target.value) : e.target.value,
            { shouldDirty: true }
          )
        }
      />
      {errors[key]?.message ? (
        <span role="alert" className="text-xs text-[var(--destructive-foreground)]">
          {errors[key].message}
        </span>
      ) : null}
    </label>
  )
  return (
    <ResponsiveModal
      open
      onClose={onClose}
      title={item ? "ویرایش محصول" : "افزودن محصول"}
      description="قیمت ورودی و حاشیه سود هر کانال، قیمت نهایی ریالی را تعیین می‌کند."
      icon={Package}
      width="max-w-3xl"
    >
      <form
        className="grid gap-4"
        noValidate
        onSubmit={handleSubmit(submitProduct)}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {field("نام محصول", "name")}
          {field("کد محصول", "code")}
          <label className="grid gap-2 text-sm font-bold">
            {uiText.products.type} *
            <NativeSelect
              required
              value={form.type}
              onChange={(e) =>
                setForm({ ...form, type: e.target.value as ProductType })
              }
            >
              <option value="" disabled>
                {uiText.products.chooseType}
              </option>
              {Object.entries(uiText.products.types).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </label>
          {field("کد دیجی‌کالا", "digikalaCode")}
          {field("صفحه دیجی‌کالا", "digikalaUrl", "url")}
          {field("دسته‌بندی", "category")}
          {field("واحد", "unit")}
        </div>
        <label className="grid gap-2 text-sm font-bold">
          توضیحات
          <Textarea
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-bold">
            ارز قیمت‌گذاری
            <NativeSelect
              value={form.pricingCurrency}
              onChange={(e) =>
                setForm({
                  ...form,
                  pricingCurrency: e.target.value as "IRR" | "USD",
                })
              }
            >
              <option value="IRR">ریال</option>
              <option value="USD">دلار</option>
            </NativeSelect>
          </label>
          {field("ترتیب نمایش", "sortOrder", "number")}
          {field("قیمت ورودی حضوری", "inPersonInputPrice", "number")}
          {form.pricingCurrency === "USD" &&
            field("درصد سود حضوری", "inPersonProfitPercent", "number")}
          {field("قیمت ورودی دیجی‌کالا", "digikalaInputPrice", "number")}
          {form.pricingCurrency === "USD" &&
            field("درصد سود دیجی‌کالا", "digikalaProfitPercent", "number")}
          {field("قیمت ورودی سایت رهسا", "websiteInputPrice", "number")}
          {form.pricingCurrency === "USD" &&
            field("درصد سود سایت رهسا", "websiteProfitPercent", "number")}
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox
            checked={form.isActive}
            onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
          />
          محصول فعال باشد
        </label>
        {errors.type?.message ? (
          <p role="alert" className="text-sm text-[var(--destructive-foreground)]">
            {errors.type.message}
          </p>
        ) : null}
        {errors.root?.server?.message ? (
          <p role="alert" className="text-sm text-[var(--destructive-foreground)]">
            {errors.root.server.message}
          </p>
        ) : null}
        <FormActions onCancel={onClose} pending={mutation.isPending} />
      </form>
    </ResponsiveModal>
  )
}

export function AdminLibrariesPage() {
  const navigate = useNavigate()
  const { sectionId } = useParams<{ sectionId?: string }>()
  const permissions = useAuthStore((s) => s.user?.permissions ?? [])
  const financialVisible = canViewFinancials(permissions)
  const available = sections.filter(
    (s) => permissions.includes(s.view) || permissions.includes(s.manage)
  )
  const availableLinkedSections = linkedSections.filter(
    (s) => permissions.includes(s.view) || permissions.includes(s.manage)
  )
  const { params, page, pageSize, patch, setPage, setPageSize } =
    useListQueryState()
  const requestedSectionId = sectionId || params.get("section") || undefined
  const selectedSection = available.find((s) => s.id === requestedSectionId)
  const showOverview = !requestedSectionId || !selectedSection
  const section = selectedSection ?? available[0]
  const search = params.get("search") || ""
  const status = enumParam(
    params.get("status"),
    ["ALL", "ACTIVE", "INACTIVE"],
    "ALL"
  )
  const productType = enumParam(
    params.get("type"),
    ["ALL", "HARDWARE", "SOFTWARE"],
    "ALL"
  )
  const setSearch = (search: string) => patch({ search }, { replace: true })
  const setStatus = (status: string) => patch({ status })
  const setProductType = (type: ProductType | "ALL") => patch({ type })
  const [editing, setEditing] = useState<LibraryItem | null | undefined>()
  const [productEditing, setProductEditing] = useState<
    Product | null | undefined
  >()
  const client = useQueryClient()
  const canManage = Boolean(
    !showOverview && section && permissions.includes(section.manage)
  )
  const canManageCurrent =
    canManage && (section?.kind !== "products" || financialVisible)
  const kind =
    !showOverview && section?.kind !== "products" ? section?.kind : undefined
  const group = section?.group
  const items = useLibraryItems(kind, group)
  const productParams = {
    type: productType === "ALL" ? undefined : productType,
    page,
    limit: pageSize,
    search: search.trim() || undefined,
    active: status === "ALL" ? undefined : String(status === "ACTIVE"),
  }
  const debouncedSearch = useDebouncedValue(search, 300)
  const products = useProducts(
    { ...productParams, search: debouncedSearch.trim() || undefined },
    !showOverview &&
      section?.kind === "products" &&
      search === debouncedSearch
  )
  const filtered = (items.data ?? []).filter(
    (i) =>
      `${i.label} ${i.code ?? ""} ${i.category ?? ""} ${i.description ?? ""}`
        .toLocaleLowerCase("fa")
        .includes(search.trim().toLocaleLowerCase("fa")) &&
      (status === "ALL" || i.isActive === (status === "ACTIVE"))
  )
  const remove = useMutation({
    mutationFn: (item: LibraryItem) =>
      removeLibraryItem(kind as LibraryKind, item.id, group),
    onSuccess: async () => {
      toast.success("آیتم غیرفعال یا حذف شد.")
      await client.invalidateQueries({ queryKey: ["admin-library"] })
      if (group === "activity-types")
        await client.invalidateQueries({ queryKey: ["activities"] })
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "حذف آیتم انجام نشد.")),
  })
  const productToggle = useToggleProduct()

  if (showOverview) {
    return (
      <EntityListPage>
        <PageHero
          title="مرکز کتابخانه‌ها"
          eyebrow="داده‌های پایه CRM"
          icon={LibraryBig}
          description="کتابخانه موردنظر را انتخاب کنید تا تنظیمات و آیتم‌های همان بخش را در صفحه‌ای مستقل مدیریت کنید."
          showRefresh={false}
        />
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...available, ...availableLinkedSections].map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  navigate(
                    "href" in item
                      ? item.href
                      : `/admin/libraries/${encodeURIComponent(item.id)}`
                  )
                }
                className="group flex min-h-36 items-start gap-3 rounded-[var(--app-radius-card)] border border-[var(--app-divider)] bg-[var(--app-surface)] p-4 text-start shadow-[var(--app-shadow-card)] transition hover:border-[var(--app-primary)]/35 hover:bg-[var(--app-primary-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-primary)]/35 sm:p-5"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[var(--app-primary-soft)] text-[var(--app-primary)] transition group-hover:bg-[var(--app-surface)]">
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <strong className="block text-sm text-[var(--app-heading)]">
                    {item.label}
                  </strong>
                  <span className="mt-2 block text-xs leading-6 text-[var(--app-text-secondary)]">
                    {item.description}
                  </span>
                  <span className="mt-4 inline-flex text-xs font-bold text-[var(--app-primary)]">
                    ورود به تنظیمات
                  </span>
                </span>
              </button>
            )
          })}
        </section>
        {!available.length && !availableLinkedSections.length ? (
          <EmptyState
            icon={LibraryBig}
            title="کتابخانه‌ای در دسترس نیست"
            description="سطح دسترسی حساب شما شامل هیچ‌کدام از کتابخانه‌ها نیست."
          />
        ) : null}
      </EntityListPage>
    )
  }
  return (
    <EntityListPage className="min-h-0 lg:grid lg:h-full lg:grid-rows-[auto_auto_minmax(0,1fr)] lg:overflow-hidden">
      <PageHero
        title={section.label}
        eyebrow="مرکز کتابخانه‌ها"
        icon={section.icon}
        description={section.description}
        primaryAction={
          canManageCurrent
            ? {
                label: `افزودن ${section.label}`,
                icon: Plus,
                onClick: () =>
                  section.kind === "products"
                    ? setProductEditing(null)
                    : setEditing(null),
              }
            : undefined
        }
        backFallback="/admin/libraries"
        onRefresh={() => Promise.all([items.refetch(), products.refetch()])}
        refreshing={items.isFetching || products.isFetching}
      />
      <section className="grid gap-3 sm:grid-cols-3">
        <MetricCard
          label="بخش‌های در دسترس"
          value={fa(available.length)}
          helper="براساس سطح دسترسی شما"
          icon={Boxes}
        />
        <MetricCard
          label={`آیتم‌های ${section.label}`}
          value={fa(
            section.kind === "products"
              ? (products.data?.meta.total ?? 0)
              : (items.data?.length ?? 0)
          )}
          helper="فعال و غیرفعال"
          icon={section.icon}
          tone="info"
        />
        <MetricCard
          label="آیتم‌های فعال"
          value={fa(
            section.kind === "products"
              ? (products.data?.data.filter((i) => i.isActive).length ?? 0)
              : (items.data?.filter((i) => i.isActive).length ?? 0)
          )}
          helper={
            section.kind === "products" ? "در صفحه جاری" : "در این کتابخانه"
          }
          icon={Tag}
          tone="success"
        />
      </section>
      <main className="grid min-w-0 content-start gap-4 lg:min-h-0 lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden">
          <section className="grid shrink-0 gap-3">
            <div className="mb-4">
              <h2 className="text-xl font-black">{section.label}</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {section.description}
              </p>
            </div>
            <DataTableToolbar
              searchValue={search}
              onSearchChange={setSearch}
              searchPlaceholder={`جست‌وجو در ${section.label}...`}
              hasActiveFilters={Boolean(
                search || status !== "ALL" || productType !== "ALL"
              )}
              onClearFilters={() =>
                patch({ search: undefined, status: undefined, type: undefined })
              }
              filters={
                <>
                  {section.kind === "products" && (
                    <NativeSelect
                      aria-label={uiText.products.type}
                      value={productType}
                      onChange={(e) => {
                        setProductType(e.target.value as ProductType | "ALL")
                      }}
                    >
                      <option value="ALL">{uiText.products.allTypes}</option>
                      {Object.entries(uiText.products.types).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        )
                      )}
                    </NativeSelect>
                  )}

                  <NativeSelect
                    aria-label={uiText.common.filters.status}
                    value={status}
                    onChange={(e) => {
                      setStatus(e.target.value)
                    }}
                  >
                    <option value="ALL">
                      {uiText.common.filters.allStatuses}
                    </option>
                    <option value="ACTIVE">فعال</option>
                    <option value="INACTIVE">غیرفعال</option>
                  </NativeSelect>
                </>
              }
            />
          </section>
          {section.kind === "products" ? (
            <QueryContent query={products}>
              <div className="flex min-h-0 flex-col gap-3" aria-label={`فهرست ${section.label}`}>
                <div className="rounded-[var(--app-radius-card)] border border-[var(--app-divider)] bg-[var(--app-surface)]/55 p-2 shadow-[var(--app-shadow-card)] lg:min-h-0 lg:flex-1 lg:overflow-hidden">
                  <div className="ui-contained-scroll overflow-visible ps-2 pe-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--app-primary)] lg:h-full lg:overflow-y-auto lg:overscroll-contain" tabIndex={0}>
                    <div className="grid auto-rows-max content-start gap-2.5">
                      {(products.data?.data ?? []).map((product) => (
                        <div key={product.id} className="grid gap-2">
                        <ProductEntityCard
                          product={product}
                          canManage={canManage}
                          canEdit={canManageCurrent}
                          financialVisible={financialVisible}
                          pending={productToggle.isPending}
                          onEdit={() => setProductEditing(product)}
                          onToggle={async () => {
                            await productToggle.mutateAsync(product)
                            toast.success("وضعیت محصول به‌روزرسانی شد.")
                          }}
                        />
                        <ProductInventory product={product} canManage={permissions.includes("inventory:manage")} />
                        </div>
                      ))}
                      {!products.data?.data.length ? <Empty /> : null}
                    </div>
                  </div>
                </div>
                <PaginationControls
                  page={page}
                  pageCount={products.data?.meta.totalPages ?? 1}
                  onPageChange={setPage}
                  pageSize={pageSize}
                  onPageSizeChange={setPageSize}
                  total={products.data?.meta.total}
                  disabled={products.isFetching}
                />
              </div>
            </QueryContent>
          ) : (
            <QueryContent query={items}>
              <div className="rounded-[var(--app-radius-card)] border border-[var(--app-divider)] bg-[var(--app-surface)]/55 p-2 shadow-[var(--app-shadow-card)] lg:min-h-0 lg:overflow-hidden" aria-label={`فهرست ${section.label}`}>
                <div className="ui-contained-scroll overflow-visible ps-2 pe-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--app-primary)] lg:h-full lg:overflow-y-auto lg:overscroll-contain" tabIndex={0}>
                  <div className="grid auto-rows-max content-start gap-2.5">
                    {filtered.map((item) => (
                      <LibraryItemEntityCard
                        key={item.id}
                        item={item}
                        section={section}
                        canManage={canManage}
                        pending={remove.isPending}
                        onEdit={() => setEditing(item)}
                        onDelete={() => remove.mutateAsync(item)}
                      />
                    ))}
                    {!filtered.length ? <Empty /> : null}
                  </div>
                </div>
              </div>
            </QueryContent>
          )}
      </main>
      {editing !== undefined ? (
        <LibraryForm
          key={editing?.id ?? `new-${kind}-${group}`}
          section={section}
          group={group}
          item={editing ?? undefined}
          onClose={() => setEditing(undefined)}
        />
      ) : null}
      {financialVisible && productEditing !== undefined ? (
        <ProductForm
          key={productEditing?.id ?? "new-product"}
          item={productEditing ?? undefined}
          onClose={() => setProductEditing(undefined)}
        />
      ) : null}
    </EntityListPage>
  )
}

function LibraryItemEntityCard({
  item,
  section,
  canManage,
  pending,
  onEdit,
  onDelete,
}: {
  item: LibraryItem
  section: Section
  canManage: boolean
  pending: boolean
  onEdit: () => void
  onDelete: () => Promise<unknown>
}) {
  const SectionIcon = section.icon
  const badges: EntityBadgeDescriptor[] = [
    {
      id: "status",
      label: item.isActive ? uiText.common.active : uiText.common.inactive,
      tone: item.isActive ? "success" : "neutral",
      dot: true,
    },
  ]
  if (item.category) {
    badges.push({ id: "category", label: item.category, tone: "info", icon: Tag })
  }
  const metadata: EntityMetadataDescriptor[] = []
  if (item.code) {
    metadata.push({
      id: "code",
      label: "کد",
      value: <code dir="ltr">{item.code}</code>,
      icon: Code2,
    })
  }
  if (item.sortOrder != null) {
    metadata.push({
      id: "sort-order",
      label: "ترتیب نمایش",
      value: fa(item.sortOrder),
      icon: Settings2,
    })
  }
  const actions: EntityAction[] = [
    {
      id: "edit",
      label: "ویرایش آیتم",
      accessibleLabel: `ویرایش ${item.label}`,
      icon: Pencil,
      onClick: onEdit,
      enabled: canManage,
    },
    {
      id: "delete",
      label: "حذف آیتم",
      accessibleLabel: `حذف ${item.label}`,
      icon: Trash2,
      onClick: onDelete,
      enabled: canManage,
      disabled: pending,
      tone: "danger",
      confirmation: {
        title: "حذف آیتم",
        description: `آیا از حذف «${item.label}» مطمئن هستید؟`,
      },
    },
  ]

  return (
    <EntityCard
      id={item.id}
      title={item.label}
      subtitle={item.description || section.description}
      fallback={<SectionIcon aria-hidden="true" className="size-6" />}
      badges={badges}
      owner={{
        name: section.label,
        role: "داده پایه CRM",
        fallback: <LibraryBig aria-hidden="true" className="size-4" />,
      }}
      metadata={metadata}
      actions={actions}
      actionLabel={`عملیات ${item.label}`}
      onClick={canManage ? onEdit : undefined}
      archived={!item.isActive}
      accentColor={item.isActive ? "var(--success)" : "var(--text-muted)"}
      ariaLabel={`${section.label}: ${item.label}`}
    />
  )
}

function ProductEntityCard({
  product,
  canManage,
  canEdit,
  financialVisible,
  pending,
  onEdit,
  onToggle,
}: {
  product: Product
  canManage: boolean
  canEdit: boolean
  financialVisible: boolean
  pending: boolean
  onEdit: () => void
  onToggle: () => Promise<unknown>
}) {
  const badges: EntityBadgeDescriptor[] = [
    {
      id: "status",
      label: product.isActive ? uiText.common.active : uiText.common.inactive,
      tone: product.isActive ? "success" : "neutral",
      dot: true,
    },
    {
      id: "type",
      label: uiText.products.types[product.type] ?? product.type,
      tone: "info",
      icon: Package,
    },
  ]
  if (product.category) {
    badges.push({ id: "category", label: product.category, tone: "secondary", icon: Tag })
  }
  const metadata: EntityMetadataDescriptor[] = []
  if (product.digikalaCode) {
    metadata.push({
      id: "digikala-code",
      label: "کد دیجی‌کالا",
      value: <code dir="ltr">{product.digikalaCode}</code>,
      icon: ShoppingBag,
    })
  }
  if (financialVisible) {
    metadata.push({
      id: "in-person-price",
      label: "قیمت حضوری",
      value: money(product.inPersonPriceIrr),
      icon: Tag,
    })
    metadata.push({
      id: "digikala-price",
      label: "قیمت دیجی‌کالا",
      value: money(product.digikalaPriceIrr),
      icon: ShoppingBag,
    })
    metadata.push({
      id: "website-price",
      label: "قیمت سایت رهسا",
      value: money(product.websitePriceIrr),
      icon: Globe2,
    })
  }
  const externalUrl = safeExternalUrl(product.digikalaUrl)
  const actions: EntityAction[] = [
    {
      id: "edit",
      label: "ویرایش محصول",
      accessibleLabel: `ویرایش ${product.name}`,
      icon: Pencil,
      onClick: onEdit,
      enabled: canEdit,
    },
    {
      id: "digikala",
      label: "مشاهده در دیجی‌کالا",
      accessibleLabel: `مشاهده ${product.name} در دیجی‌کالا`,
      icon: ShoppingBag,
      onClick: () => {
        if (externalUrl) window.open(externalUrl, "_blank", "noopener,noreferrer")
      },
      enabled: Boolean(externalUrl),
    },
    {
      id: "toggle",
      label: product.isActive ? "غیرفعال‌کردن" : "فعال‌کردن",
      accessibleLabel: `${product.isActive ? "غیرفعال‌کردن" : "فعال‌کردن"} ${product.name}`,
      icon: product.isActive ? CircleOff : CircleCheckBig,
      onClick: onToggle,
      enabled: canManage,
      disabled: pending,
      tone: product.isActive ? "danger" : "default",
      confirmation: product.isActive
        ? {
            title: "غیرفعال‌کردن محصول",
            description: `آیا از غیرفعال‌کردن «${product.name}» مطمئن هستید؟`,
          }
        : undefined,
    },
  ]

  return (
    <EntityCard
      id={product.id}
      title={product.name}
      subtitle={product.description || product.code}
      fallback={<Package aria-hidden="true" className="size-6" />}
      badges={badges}
      ownerFallback={
        <span className="grid gap-1">
          <span>کد محصول</span>
          <code dir="ltr" className="font-semibold text-[var(--app-heading)]">
            {product.code || "—"}
          </code>
        </span>
      }
      metadata={metadata}
      actions={actions}
      actionLabel={`عملیات ${product.name}`}
      onClick={canEdit ? onEdit : undefined}
      archived={!product.isActive}
      accentColor={product.isActive ? "var(--primary)" : "var(--text-muted)"}
      ariaLabel={`محصول: ${product.name}`}
    />
  )
}

function Empty() {
  return (
    <EmptyState
      icon={BookOpen}
      title={uiText.common.table.noResults}
      description={uiText.common.table.noResultsDescription}
    />
  )
}
