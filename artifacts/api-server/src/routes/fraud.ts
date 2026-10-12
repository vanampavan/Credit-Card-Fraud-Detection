import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router, type IRouter } from "express";
import {
  GetFraudLabQueryParams,
  GetFraudLabResponse,
  PredictFraudBody,
  PredictFraudResponse,
  RetrainFraudLabBody,
  RetrainFraudLabResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();
const apiServerDist = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(apiServerDist, "../../../");
const pythonExecutable =
  process.env.PYTHON_EXECUTABLE ??
  path.join(projectRoot, ".pythonlibs", "bin", "python");
const pythonScript = path.join(
  projectRoot,
  "artifacts",
  "api-server",
  "src",
  "ml",
  "fraud_model.py",
);
const DEFAULT_SEED = 202603;

function runModel(action: "lab" | "predict", input: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    execFile(
      pythonExecutable,
      [pythonScript, action, input],
      {
        cwd: projectRoot,
        timeout: 30_000,
        maxBuffer: 4 * 1024 * 1024,
      },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr.trim() || error.message));
          return;
        }

        try {
          resolve(JSON.parse(stdout));
        } catch {
          reject(new Error("Python model returned invalid JSON."));
        }
      },
    );
  });
}

router.get("/fraud/lab", async (req, res): Promise<void> => {
  const parsed = GetFraudLabQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const result = await runModel("lab", String(parsed.data.seed ?? DEFAULT_SEED));
    res.json(GetFraudLabResponse.parse(result));
  } catch (error) {
    req.log.error({ err: error }, "Could not train the fraud demo model");
    res.status(503).json({ error: "The fraud demo model is unavailable." });
  }
});

router.post("/fraud/lab", async (req, res): Promise<void> => {
  const parsed = RetrainFraudLabBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const result = await runModel("lab", String(parsed.data.seed));
    res.json(RetrainFraudLabResponse.parse(result));
  } catch (error) {
    req.log.error({ err: error }, "Could not retrain the fraud demo model");
    res.status(503).json({ error: "The fraud demo model is unavailable." });
  }
});

router.post("/fraud/predict", async (req, res): Promise<void> => {
  const parsed = PredictFraudBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  try {
    const result = await runModel(
      "predict",
      JSON.stringify(parsed.data),
    );
    res.json(PredictFraudResponse.parse(result));
  } catch (error) {
    req.log.error({ err: error }, "Could not score the fraud demo transaction");
    res.status(503).json({ error: "The fraud demo model is unavailable." });
  }
});

export default router;
