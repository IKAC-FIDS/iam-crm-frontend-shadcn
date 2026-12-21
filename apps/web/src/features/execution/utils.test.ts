import { describe, expect, it } from "vitest"

import type {
  ExecutionCase,
  ExecutionPipeline,
  ExecutionStage,
} from "./types"
import {
  canCreateExecutionCase,
  executionPipelineIssues,
  getAvailableExecutionTransitions,
  isExecutionCaseReceipt,
  normalizeExecutionCodeInput,
  normalizeIntegerInput,
} from "./utils"

const basePermissions = [
  "execution-case:view",
  "execution-case:create",
  "execution-case:change-stage",
  "execution-pipeline:view",
  "opportunity:view",
]

const stages: ExecutionStage[] = [
  {
    id: "start",
    code: "START",
    name: "شروع",
    sortOrder: 0,
    isInitial: true,
    isActive: true,
    outcome: null,
    requireChecklist: false,
  },
  {
    id: "work",
    code: "WORK",
    name: "اجرا",
    sortOrder: 1,
    isInitial: false,
    isActive: true,
    outcome: null,
    requireChecklist: false,
  },
  {
    id: "done",
    code: "DONE",
    name: "تکمیل",
    sortOrder: 2,
    isInitial: false,
    isActive: true,
    outcome: "COMPLETED",
    requireChecklist: false,
  },
]

const pipeline: Pick<ExecutionPipeline, "stages" | "transitions"> = {
  stages,
  transitions: [
    {
      id: "t1",
      fromStageId: "start",
      toStageId: "work",
      isActive: true,
      requireNote: false,
    },
    {
      id: "t2",
      fromStageId: "work",
      toStageId: "done",
      isActive: true,
      requireNote: true,
    },
  ],
}

function caseLike(
  overrides: Partial<ExecutionCase> = {}
): Pick<ExecutionCase, "status" | "stageId"> {
  return { status: "ACTIVE", stageId: "work", ...overrides }
}

describe("execution case permissions", () => {
  const won = {
    archivedAt: null,
    stage: { isTerminal: true, terminalType: "WON" },
  }

  it("requires a won, non-archived opportunity and all creation permissions", () => {
    expect(canCreateExecutionCase(basePermissions, won)).toBe(true)
    expect(canCreateExecutionCase(basePermissions, { ...won, archivedAt: "2026-01-01" })).toBe(false)
    expect(canCreateExecutionCase(basePermissions, { ...won, stage: { isTerminal: true, terminalType: "LOST" } })).toBe(false)
    expect(canCreateExecutionCase(basePermissions, { ...won, stage: { isTerminal: false, terminalType: "WON" } })).toBe(false)
    expect(canCreateExecutionCase(basePermissions.filter((item) => item !== "execution-pipeline:view"), won)).toBe(false)
    expect(canCreateExecutionCase(undefined, won)).toBe(false)
  })

  it("recognises mutation receipts without confusing them with full cases", () => {
    expect(isExecutionCaseReceipt({ id: "case-1", revision: 4 })).toBe(true)
    expect(isExecutionCaseReceipt({ id: "case-1", revision: 4, title: "پرونده" })).toBe(false)
    expect(isExecutionCaseReceipt(null)).toBe(false)
  })
})

describe("execution transitions", () => {
  it("returns only active transitions from the current active stage", () => {
    const targets = getAvailableExecutionTransitions(
      caseLike({ status: "ACTIVE", stageId: "start" }),
      pipeline,
      basePermissions
    )
    expect(targets.map((target) => target.toStage.id)).toEqual(["work"])
    expect(targets[0].requiresNote).toBe(false)
  })

  it("hides terminal transitions until the user has close permission", () => {
    expect(
      getAvailableExecutionTransitions(
        caseLike({ status: "ACTIVE", stageId: "work" }),
        pipeline,
        basePermissions.filter((item) => item !== "execution-case:close")
      )
    ).toEqual([])
    const targets = getAvailableExecutionTransitions(
      caseLike({ status: "ACTIVE", stageId: "work" }),
      pipeline,
      [...basePermissions, "execution-case:close"]
    )
    expect(targets).toHaveLength(1)
    expect(targets[0].toStage.id).toBe("done")
    expect(targets[0].requiresNote).toBe(true)
    expect(targets[0].requiresCompletionSummary).toBe(true)
  })

  it("requires a cancellation reason for terminal cancellation stages", () => {
    const cancelPipeline: Pick<ExecutionPipeline, "stages" | "transitions"> = {
      stages: [
        ...stages,
        {
          id: "cancel",
          code: "CANCEL",
          name: "لغو",
          sortOrder: 3,
          isInitial: false,
          isActive: true,
          outcome: "CANCELLED",
          requireChecklist: false,
        },
      ],
      transitions: [
        {
          id: "cancel-edge",
          fromStageId: "work",
          toStageId: "cancel",
          isActive: true,
          requireNote: false,
        },
      ],
    }
    const targets = getAvailableExecutionTransitions(
      caseLike({ stageId: "work" }),
      cancelPipeline,
      [...basePermissions, "execution-case:close"]
    )
    expect(targets[0].cancelsCase).toBe(true)
    expect(targets[0].requiresNote).toBe(true)
  })

  it("does not offer transitions for on-hold, closed, or terminal current stages", () => {
    expect(getAvailableExecutionTransitions(caseLike({ status: "ON_HOLD", stageId: "start" }), pipeline, basePermissions)).toEqual([])
    expect(getAvailableExecutionTransitions(caseLike({ status: "COMPLETED", stageId: "start" }), pipeline, basePermissions)).toEqual([])
    expect(getAvailableExecutionTransitions(caseLike({ stageId: "done" }), pipeline, basePermissions)).toEqual([])
  })
})

describe("execution form input normalization", () => {
  it("converts spaces and invalid characters in stage codes", () => {
    expect(normalizeExecutionCodeInput("project delivery")).toBe("PROJECT_DELIVERY")
    expect(normalizeExecutionCodeInput("step 2!")).toBe("STEP_2")
    expect(normalizeExecutionCodeInput("step-2_test")).toBe("STEP-2_TEST")
  })

  it("accepts Persian and Arabic digits in numeric fields", () => {
    expect(normalizeIntegerInput("۲")).toBe("2")
    expect(normalizeIntegerInput("١٢ روز")).toBe("12")
    expect(normalizeIntegerInput("abc")).toBe("")
  })
})

describe("execution pipeline readiness", () => {
  it("accepts a connected graph with one initial and one completion stage", () => {
    expect(executionPipelineIssues(pipeline)).toEqual([])
  })

  it("reports missing initial and completion stages", () => {
    const issues = executionPipelineIssues({ stages: [], transitions: [] })
    expect(issues).toEqual(
      expect.arrayContaining([
        "دقیقاً یک مرحله آغازین فعال لازم است.",
        "حداقل یک مرحله تکمیل فعال تعریف کنید.",
      ])
    )
  })

  it("reports unreachable stages, dead ends and invalid active edges", () => {
    const broken: Pick<ExecutionPipeline, "stages" | "transitions"> = {
      stages: [
        ...stages,
        {
          id: "orphan",
          code: "ORPHAN",
          name: "بی‌مسیر",
          sortOrder: 4,
          isInitial: false,
          isActive: true,
          outcome: null,
          requireChecklist: false,
        },
        {
          id: "loop",
          code: "LOOP",
          name: "حلقه",
          sortOrder: 5,
          isInitial: false,
          isActive: true,
          outcome: null,
          requireChecklist: false,
        },
      ],
      transitions: [
        {
          id: "broken-edge",
          fromStageId: "loop",
          toStageId: "loop",
          isActive: true,
          requireNote: false,
        },
        {
          id: "inactive-target",
          fromStageId: "work",
          toStageId: "missing",
          isActive: true,
          requireNote: false,
        },
      ],
    }
    const issues = executionPipelineIssues(broken)
    expect(issues).toEqual(
      expect.arrayContaining([
        "همه مراحل فعال باید از مرحله آغازین قابل دسترسی باشند.",
        "همه مراحل فعال باید مسیری تا یک مرحله پایانی داشته باشند.",
        "مسیر فعال نباید به مرحله غیرفعال متصل باشد.",
      ])
    )
  })
})
