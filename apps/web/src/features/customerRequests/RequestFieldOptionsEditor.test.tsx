import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { cleanup, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"
import { RequestFieldOptionsEditor } from "./RequestFieldOptionsEditor"
import type { FormField } from "./customerRequests.types"

afterEach(cleanup)

function Editor() {
  const [field, setField] = useState<FormField>({ key: "product", label: "محصول", type: "SELECT", options: [] })
  return <RequestFieldOptionsEditor field={field} onChange={patch => setField(current => ({ ...current, ...patch }))} />
}

describe("request field options", () => {
  it("preserves Persian and English commas while typing manual labels", async () => {
    const user = userEvent.setup()
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><Editor /></QueryClientProvider>)
    await user.click(screen.getByRole("button", { name: "افزودن گزینه" }))
    const input = screen.getByRole("textbox", { name: "عنوان گزینه 1" })
    await user.type(input, "فوری، عادی, تست")
    expect(input).toHaveValue("فوری، عادی, تست")
    await user.click(screen.getByRole("button", { name: "افزودن گزینه" }))
    expect(screen.getAllByRole("textbox")).toHaveLength(2)
    await user.click(screen.getByRole("button", { name: "حذف گزینه فوری، عادی, تست" }))
    expect(screen.getAllByRole("textbox")).toHaveLength(1)
  })
})
