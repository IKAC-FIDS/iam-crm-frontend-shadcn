import { createRoot } from "react-dom/client"
import { Button } from "@workspace/ui/components/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@workspace/ui/components/dialog"

export function inventoryConfirmation<T extends string>(message: string, choices: { value: T; label: string }[]): Promise<T | null> {
  return new Promise((resolve) => {
    const container = document.createElement("div")
    document.body.appendChild(container)
    const root = createRoot(container)
    let done = false
    const finish = (value: T | null) => {
      if (done) return
      done = true
      resolve(value)
      queueMicrotask(() => { root.unmount(); container.remove() })
    }
    root.render(<Dialog open onOpenChange={(open) => { if (!open) finish(null) }}>
      <DialogContent dir="rtl">
        <DialogHeader><DialogTitle>تأیید تغییر موجودی</DialogTitle><DialogDescription className="whitespace-pre-line">{message}</DialogDescription></DialogHeader>
        <div className="flex flex-wrap gap-2">{choices.map((choice) => <Button key={choice.value} onClick={() => finish(choice.value)}>{choice.label}</Button>)}<Button variant="outline" onClick={() => finish(null)}>انصراف از تغییر وضعیت</Button></div>
      </DialogContent>
    </Dialog>)
  })
}
