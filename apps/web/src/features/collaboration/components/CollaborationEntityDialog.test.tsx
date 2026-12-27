import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { CollaborationEntityDialog } from "./CollaborationEntityDialog"

describe("CollaborationEntityDialog", () => {
  it("edits a channel and submits the selected parent topic", async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <CollaborationEntityDialog
        open
        mode="channel"
        initial={{
          name: "کانال نمونه",
          description: "توضیح",
          visibility: "PUBLIC",
          topicId: "topic-1",
        }}
        topicOptions={[
          { id: "topic-1", name: "موضوع اول", category: "TENDER" },
          { id: "topic-2", name: "موضوع دوم", category: "INTERNAL" },
        ]}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    )

    const select = screen.getByLabelText("موضوع والد")
    await user.selectOptions(select, "topic-2")
    await user.click(screen.getByRole("button", { name: "ذخیره تغییرات" }))

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "کانال نمونه",
        visibility: "PUBLIC",
        topicId: "topic-2",
      })
    )
  })

  it("uses the default topic for a newly created channel", async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(
      <CollaborationEntityDialog
        open
        mode="channel"
        defaultTopicId="topic-2"
        topicOptions={[
          { id: "topic-1", name: "موضوع اول", category: "TENDER" },
          { id: "topic-2", name: "موضوع دوم", category: "INTERNAL" },
        ]}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />
    )
    await user.type(screen.getByLabelText("نام"), "کانال تازه")
    await user.click(screen.getByRole("button", { name: "ایجاد" }))
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "کانال تازه",
        topicId: "topic-2",
      })
    )
  })
})
