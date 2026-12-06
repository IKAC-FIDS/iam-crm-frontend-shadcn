import { useState } from "react"
import { useInfiniteQuery } from "@tanstack/react-query"
import { NativeSelect } from "@workspace/ui/components/native-select"
import { Button } from "@workspace/ui/components/button"
import { TaskOptionSelect } from "@/features/tasks/components/TaskOptionSelect"
import type { TaskOption } from "@/features/tasks/types/task.types"
import { useDebouncedValue } from "@/lib/useDebouncedValue"
import { leadBankApi } from "./leadBankApi"

export type LeadAssignmentValue = { scope: "SELF" | "TEAM" | "ORGANIZATION"; team?: TaskOption; assignee?: TaskOption }

export function LeadAssignment({ value, onChange, disabled }: { value: LeadAssignmentValue; onChange: (value: LeadAssignmentValue) => void; disabled: boolean }) {
  const [teamSearch, setTeamSearch] = useState("")
  const [ownerSearch, setOwnerSearch] = useState("")
  const teamsSearch = useDebouncedValue(teamSearch, 300)
  const ownersSearch = useDebouncedValue(ownerSearch, 300)
  const teams = useInfiniteQuery({ queryKey: ["lead-assignment-teams", teamsSearch], initialPageParam: 1,
    queryFn: ({ pageParam }) => leadBankApi.assignmentOptions("teams", { page: pageParam, search: teamsSearch }),
    getNextPageParam: page => page.meta.hasNext ? page.meta.page + 1 : undefined, enabled: value.scope === "TEAM" })
  const owners = useInfiniteQuery({ queryKey: ["lead-assignment-owners", value.scope, value.team?.id, ownersSearch], initialPageParam: 1,
    queryFn: ({ pageParam }) => leadBankApi.assignmentOptions("owners", { page: pageParam, search: ownersSearch, ...(value.scope === "TEAM" ? { teamId: value.team?.id } : {}) }),
    getNextPageParam: page => page.meta.hasNext ? page.meta.page + 1 : undefined, enabled: value.scope === "ORGANIZATION" || (value.scope === "TEAM" && !!value.team) })
  return <section className="space-y-3 rounded-xl border p-4" aria-label="واگذاری مسئولیت">
    <h3 className="font-semibold">واگذاری</h3>
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block space-y-2"><span>دامنه واگذاری</span><NativeSelect disabled={disabled} value={value.scope} onChange={e => { setTeamSearch(""); setOwnerSearch(""); onChange({ scope: e.target.value as LeadAssignmentValue["scope"] }) }}><option value="SELF">خودم</option><option value="TEAM">تیم</option><option value="ORGANIZATION">سازمان</option></NativeSelect></label>
      {value.scope === "TEAM" && <div className="space-y-2"><p>تیم</p><TaskOptionSelect value={value.team?.id} selectedOption={value.team} options={teams.data?.pages.flatMap(page => page.data) ?? []} search={teamSearch} onSearchChange={setTeamSearch} placeholder="انتخاب تیم" onChange={team => { setOwnerSearch(""); onChange({ scope: "TEAM", team }) }} allowEmpty={false} disabled={disabled} loading={teams.isLoading} hasMore={teams.hasNextPage} loadingMore={teams.isFetchingNextPage} onLoadMore={() => void teams.fetchNextPage()} /></div>}
      {value.scope !== "SELF" ? <div className="space-y-2"><p>مسئول</p><TaskOptionSelect value={value.assignee?.id} selectedOption={value.assignee} options={owners.data?.pages.flatMap(page => page.data) ?? []} search={ownerSearch} onSearchChange={setOwnerSearch} placeholder="انتخاب مسئول" onChange={assignee => onChange({ ...value, assignee })} allowEmpty={false} disabled={disabled || (value.scope === "TEAM" && !value.team)} loading={owners.isLoading} hasMore={owners.hasNextPage} loadingMore={owners.isFetchingNextPage} onLoadMore={() => void owners.fetchNextPage()} /><p className="text-xs text-muted-foreground">برای ایجاد شرکت، انتخاب مسئول الزامی است.</p></div> : <p className="self-end rounded-xl bg-muted p-3 text-sm">شرکت به خود شما واگذار می‌شود.</p>}
    </div>
    {(teams.isError || owners.isError) && <div role="alert">دریافت گزینه‌های واگذاری ناموفق بود. <Button type="button" variant="outline" onClick={() => { if (teams.isError) void teams.refetch(); if (owners.isError) void owners.refetch() }}>تلاش مجدد</Button></div>}
  </section>
}
