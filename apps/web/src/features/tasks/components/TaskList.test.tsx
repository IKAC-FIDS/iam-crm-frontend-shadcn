import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router-dom"
import { describe, expect, it, vi } from "vitest"

import type { Task } from "../types/task.types"
import { TaskList } from "./TaskList"
import { uiText } from "@/config/uiText"
import { localDayLabel } from "@/lib/date/jalali"

const task = {
  id: "task-1",
  title: "پیگیری قرارداد",
  description: "هماهنگی مرحله بعد",
  status: "TODO",
  priority: "HIGH",
  assignmentScope: "SELF",
  requiresReview: false,
  reviewStatus: "NOT_REQUIRED",
  createdAt: "2026-09-11T08:00:00.000Z",
  updatedAt: "2026-09-11T08:00:00.000Z",
  company: { id: "company-1", brandName: "شرکت نمونه" },
  assignedTo: { id: "user-1", fullName: "کاربر نمونه" },
} satisfies Task

describe("TaskList", () => {
  it("renders the unified card with all permitted actions visible", async () => {
    const user = userEvent.setup()
    const onEdit = vi.fn()
    const onAction = vi.fn()

    render(
      <MemoryRouter>
        <TaskList tasks={[task]} canCreate canUpdate canAssign canDelete onCreate={vi.fn()} onEdit={onEdit} onAction={onAction} />
      </MemoryRouter>
    )

    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    expect(screen.getByText("شرکت نمونه")).toBeInTheDocument()
    expect(screen.getByText("کاربر نمونه")).toBeInTheDocument()
    expect(screen.getByText("واگذاری مستقیم به این کاربر")).toBeInTheDocument()
    expect(screen.queryByText("شخصی")).not.toBeInTheDocument()
    expect(screen.queryByText("۰ از ۰")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: /ویرایش/ })).toBeVisible()
    expect(screen.getByRole("button", { name: /تغییر مسئول/ })).toBeVisible()
    expect(screen.getByRole("button", { name: /تغییر وضعیت/ })).toBeVisible()
    expect(screen.getByRole("button", { name: /حذف/ })).toBeVisible()

    await user.click(screen.getByRole("button", { name: /ویرایش/ }))
    await user.click(screen.getByRole("button", { name: /تغییر مسئول/ }))
    expect(onEdit).toHaveBeenCalledWith(task)
    expect(onAction).toHaveBeenCalledWith(task, "assign")
  })

  it("groups tasks by creation day and shows the newest task first", () => {
    const firstDayMorning = "2020-01-01T08:00:00.000Z"
    const firstDayLater = "2020-01-01T10:00:00.000Z"
    const secondDay = "2020-01-03T08:00:00.000Z"
    render(
      <MemoryRouter>
        <TaskList
          tasks={[
            { ...task, id: "task-a", title: "کار الف", createdAt: firstDayMorning },
            { ...task, id: "task-b", title: "کار ب", createdAt: firstDayLater },
            { ...task, id: "task-c", title: "کار ج", createdAt: secondDay },
          ]}
          canCreate={false}
          canUpdate={false}
          canAssign={false}
          canDelete={false}
          onCreate={vi.fn()}
          onEdit={vi.fn()}
          onAction={vi.fn()}
        />
      </MemoryRouter>
    )

    expect(
      screen.getByRole("heading", {
        name: localDayLabel(secondDay, uiText.common.relativeDays),
      })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("heading", {
        name: localDayLabel(firstDayMorning, uiText.common.relativeDays),
      })
    ).toBeInTheDocument()
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(2)
    expect(
      screen.getAllByText(/^کار (الف|ب|ج)$/).map((node) => node.textContent)
    ).toEqual(["کار ج", "کار ب", "کار الف"])
  })

  it("labels an unfinished overdue task without relying on color alone", () => {
    render(
      <MemoryRouter>
        <TaskList
          tasks={[{ ...task, dueAt: "2020-01-01T08:00:00.000Z" }]}
          canCreate={false}
          canUpdate={false}
          canAssign={false}
          canDelete={false}
          onCreate={vi.fn()}
          onEdit={vi.fn()}
          onAction={vi.fn()}
        />
      </MemoryRouter>
    )

    expect(screen.getByText("سررسید گذشته")).toBeVisible()
  })
})
