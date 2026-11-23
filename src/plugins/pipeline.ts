import type {
  ConfigurablePlugin,
  Extraction,
  Plugin,
  PluginContext,
} from "../index.ts";

interface PipelineOptions {
  name?: string;
  plan: PipelineStep;
}

export type PipelineStep = string | Plugin | PipelineGroup;

type PipelineSteps = readonly [PipelineStep, ...PipelineStep[]];

interface PipelineGroup {
  readonly op: "first" | "all";
  readonly steps: PipelineSteps;
}

async function evaluate(
  step: PipelineStep,
  context: PluginContext,
): Promise<readonly Extraction[]> {
  if (typeof step === "string" || "execute" in step)
    return context.extract(step);

  if (step.op === "first") {
    for (const child of step.steps) {
      const results = await evaluate(child, context);
      if (results.length) return results;
    }
    return [];
  }

  const results: Extraction[] = [];
  for (const child of step.steps) {
    const batch = await evaluate(child, context);
    for (const result of batch) results.push(result);
  }
  return results;
}

export const pipeline: ConfigurablePlugin<PipelineOptions> & {
  all(...steps: PipelineSteps): PipelineGroup;
  first(...steps: PipelineSteps): PipelineGroup;
} = {
  name: "pipeline",
  execute() {
    throw new Error(
      "Pipeline requires a plan. Use pipeline.configure({ plan }).",
    );
  },
  all(...steps) {
    return { op: "all", steps };
  },
  first(...steps) {
    return { op: "first", steps };
  },
  configure({ name = "pipeline", plan }) {
    return {
      name,
      execute:
        plan == null ? pipeline.execute : (context) => evaluate(plan, context),
    };
  },
};
