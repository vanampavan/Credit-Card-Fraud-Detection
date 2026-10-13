import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUpDown,
  BadgeCheck,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Download,
  FileSpreadsheet,
  Filter,
  FlaskConical,
  Gauge,
  Globe2,
  Search,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Store,
  TrainFront,
  RefreshCw,
  Clock3,
} from 'lucide-react';
import {
  useGetFraudLab,
  usePredictFraud,
  useRetrainFraudLab,
  type FraudLab,
  type FraudMetrics,
  type FraudObservation,
} from '@workspace/api-client-react';

type MetricSnapshot = FraudMetrics;
type FilterMode = 'all' | 'review' | 'clear';
type SortMode = 'risk' | 'amount' | 'recent';

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function pct(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function calculateAtThreshold(rows: FraudObservation[], threshold: number): MetricSnapshot {
  const confusion = {
    truePositive: 0,
    falsePositive: 0,
    trueNegative: 0,
    falseNegative: 0,
  };
  rows.forEach((row) => {
    const predicted = row.score >= threshold;
    if (row.actualFraud && predicted) confusion.truePositive += 1;
    else if (row.actualFraud) confusion.falseNegative += 1;
    else if (predicted) confusion.falsePositive += 1;
    else confusion.trueNegative += 1;
  });
  const precision = confusion.truePositive + confusion.falsePositive
    ? confusion.truePositive / (confusion.truePositive + confusion.falsePositive)
    : 0;
  const recall = confusion.truePositive + confusion.falseNegative
    ? confusion.truePositive / (confusion.truePositive + confusion.falseNegative)
    : 0;
  const accuracy = rows.length
    ? (confusion.truePositive + confusion.trueNegative) / rows.length
    : 0;
  return {
    ...confusion,
    accuracy,
    precision,
    recall,
    f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0,
    auc: 0,
  };
}

function MetricTile({
  label,
  value,
  detail,
  accent,
}: {
  label: string;
  value: string;
  detail: string;
  accent: 'green' | 'amber' | 'blue';
}) {
  return (
    <article className="panel metric-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{label}</p>
          <p className="display-font mt-3 text-[30px] font-extrabold leading-none tracking-[-.045em] text-[#20343b]" data-testid={`metric-${label.toLowerCase().replaceAll(' ', '-')}`}>
            {value}
          </p>
        </div>
        <span className={`mt-0.5 flex h-9 w-9 items-center justify-center rounded-xl ${accent === 'green' ? 'bg-[#e1f0e8] text-[#2e7659]' : accent === 'amber' ? 'bg-[#fbefd9] text-[#a26a20]' : 'bg-[#e4edf0] text-[#416d7a]'}`}>
          {accent === 'green' ? <BadgeCheck size={18} /> : accent === 'amber' ? <Activity size={18} /> : <Gauge size={18} />}
        </span>
      </div>
      <p className="mt-3 text-xs leading-5 text-[#76837f]">{detail}</p>
    </article>
  );
}

function App() {
  const labQuery = useGetFraudLab();
  const retrain = useRetrainFraudLab();
  const prediction = usePredictFraud();
  const [lab, setLab] = useState<FraudLab | null>(null);
  const [threshold, setThreshold] = useState(0.5);
  const [nextSeed, setNextSeed] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [sort, setSort] = useState<SortMode>('risk');
  const [page, setPage] = useState(0);
  const [form, setForm] = useState({
    amount: '235',
    hour: '22',
    distanceKm: '680',
    recentTransactions: '3',
    international: false,
    newMerchant: true,
  });

  useEffect(() => {
    const nextLab = labQuery.data;
    if (!nextLab || lab) return;
    if (!nextLab.model) return;

    setLab(nextLab);
    setNextSeed(nextLab.model.seed + 1);
    setThreshold(nextLab.model.threshold);
  }, [labQuery.data, lab]);

  const currentLab = lab ?? labQuery.data ?? null;
  const model = currentLab?.model ?? null;
  const observations = currentLab?.transactions ?? [];
  const testRows = useMemo(
    () => observations.filter((row) => row.partition === 'test'),
    [observations],
  );
  const metrics = useMemo(
    () => calculateAtThreshold(testRows, threshold),
    [testRows, threshold],
  );

  const filteredRows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return observations
      .filter((row) => {
        const decision = row.score >= threshold ? 'review' : 'clear';
        const matchesFilter = filter === 'all' || decision === filter;
        const matchesSearch = !needle || [
          row.id,
          row.category,
          row.international ? 'international' : 'domestic',
          row.newMerchant ? 'new merchant' : 'known merchant',
          row.actualFraud ? 'fraud' : 'legitimate',
        ].join(' ').toLowerCase().includes(needle);
        return matchesFilter && matchesSearch;
      })
      .sort((a, b) => {
        if (sort === 'amount') return b.amount - a.amount;
        if (sort === 'recent') return b.recentTransactions - a.recentTransactions;
        return b.score - a.score;
      });
  }, [observations, search, filter, sort, threshold]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const visibleRows = filteredRows.slice(page * pageSize, (page + 1) * pageSize);

  useEffect(() => {
    setPage(0);
  }, [search, filter, sort]);

  const updateThreshold = (value: number) => setThreshold(value);
  const handleRetrain = () => {
    if (!currentLab || !model) return;
    const seed = nextSeed ?? model.seed + 1;
    retrain.mutate(
      { data: { seed } },
      {
        onSuccess: (updatedLab) => {
          setLab(updatedLab);
          setThreshold(updatedLab.model.threshold);
          setNextSeed(updatedLab.model.seed + 1);
          setPage(0);
        },
      },
    );
  };

  const downloadCsv = () => {
    const header = ['id', 'amount', 'hour', 'distance_km', 'recent_transactions', 'international', 'new_merchant', 'category', 'fraud_score', 'actual_label', 'partition'];
    const rows = observations.map((row) => [
      row.id,
      row.amount.toFixed(2),
      row.hour,
      row.distanceKm,
      row.recentTransactions,
      row.international ? 'true' : 'false',
      row.newMerchant ? 'true' : 'false',
      `"${row.category.replaceAll('"', '""')}"`,
      row.score.toFixed(4),
      row.actualFraud ? 'fraud' : 'legitimate',
      row.partition,
    ].join(','));
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `fraud-lab-seed-${currentLab?.model.seed ?? 'demo'}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const submitPrediction = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!currentLab || !model) return;
    prediction.mutate({
      data: {
        amount: Number(form.amount),
        hour: Number(form.hour),
        distanceKm: Number(form.distanceKm),
        recentTransactions: Number(form.recentTransactions),
        international: form.international,
        newMerchant: form.newMerchant,
        seed: model.seed,
      },
    });
  };

  const predicted = prediction.data;
  const percent = (value: number) => `${Math.round(value * 100)}%`;

  if (labQuery.isLoading && !currentLab) {
    return (
      <main className="app-shell flex min-h-[100dvh]">
        <div className="sidebar hidden w-[248px] shrink-0 p-6 md:block" />
        <div className="w-full p-6 md:p-10">
          <div className="mx-auto max-w-[1350px] animate-pulse space-y-7">
            <div className="h-6 w-48 rounded bg-[#e6e3d9]" />
            <div className="h-24 w-2/3 rounded-2xl bg-[#e6e3d9]" />
            <div className="grid gap-4 md:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-32 rounded-2xl bg-[#e6e3d9]" />)}</div>
            <div className="h-[350px] rounded-2xl bg-[#e6e3d9]" />
          </div>
        </div>
      </main>
    );
  }

  if (labQuery.isError && !currentLab) {
    return (
      <main className="app-shell grid min-h-[100dvh] place-items-center p-6">
        <section className="panel max-w-md p-8 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#fbefd9] text-[#a26a20]"><AlertTriangle size={22} /></div>
          <h1 className="display-font text-xl font-bold">The lab could not load</h1>
          <p className="mt-2 text-sm leading-6 text-[#76837f]">The demo model is not reachable right now. Try again in a moment.</p>
          <button type="button" onClick={() => labQuery.refetch()} className="mt-6 rounded-xl bg-[#23765d] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1c634d]" data-testid="button-retry-load">Retry loading</button>
        </section>
      </main>
    );
  }

  if (!currentLab || !model) {
    return (
      <main className="app-shell flex min-h-[100dvh]">
        <div className="sidebar hidden w-[248px] shrink-0 p-6 md:block" />
        <div className="w-full p-6 md:p-10">
          <div className="mx-auto max-w-[1350px] animate-pulse space-y-7">
            <div className="h-6 w-48 rounded bg-[#e6e3d9]" />
            <div className="h-24 w-2/3 rounded-2xl bg-[#e6e3d9]" />
            <div className="grid gap-4 md:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-32 rounded-2xl bg-[#e6e3d9]" />)}</div>
            <div className="h-[350px] rounded-2xl bg-[#e6e3d9]" />
          </div>
        </div>
      </main>
    );
  }

  const recallMisses = metrics.falseNegative;
  const flaggedCount = metrics.truePositive + metrics.falsePositive;

  return (
    <div className="app-shell min-h-[100dvh]">
      <aside className="sidebar fixed inset-y-0 left-0 z-20 hidden w-[246px] flex-col md:flex">
        <div className="flex items-center gap-3 px-6 pb-8 pt-7">
          <div className="brand-mark grid h-10 w-10 place-items-center rounded-[13px]"><Shield size={21} strokeWidth={2.2} /></div>
          <div>
            <p className="display-font text-[15px] font-extrabold tracking-[-.03em]">Fraud Detection</p>
            <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[.16em] text-[#aebdb8]">Lab / 01</p>
          </div>
        </div>
        <div className="px-4">
          <p className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[.16em] text-[#9aada8]">Workspace</p>
          <a href="#overview" className="tab-link mb-1 flex items-center gap-3 rounded-xl bg-[#2a474d] px-3 py-3 text-sm font-semibold text-[#f4f0e5]" data-testid="link-overview"><Gauge size={17} className="text-[#f1ae55]" /> Model overview</a>
          <a href="#evaluation" className="tab-link mb-1 flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-[#c3d0ca] hover:bg-[#2a4148]" data-testid="link-evaluation"><Activity size={17} /> Evaluation</a>
          <a href="#transactions" className="tab-link flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-[#c3d0ca] hover:bg-[#2a4148]" data-testid="link-transactions"><FileSpreadsheet size={17} /> Transactions</a>
        </div>
        <div className="mt-auto px-5 pb-6">
          <div className="rounded-2xl border border-[#40565a] bg-[#243c42] p-4">
            <div className="mb-3 flex items-center gap-2 text-[#f1ae55]"><BookOpen size={15} /><span className="text-[10px] font-bold uppercase tracking-[.12em]">Learning note</span></div>
            <p className="text-xs leading-[1.65] text-[#d3ddd7]">A model learns patterns from examples. It does not know whether a future payment is truly fraudulent.</p>
            <div className="mt-4 flex items-center gap-2 text-[10px] font-medium text-[#9fb4ae]"><ShieldCheckIcon /> Synthetic data only</div>
          </div>
          <p className="mt-5 px-1 text-[10px] tracking-[.04em] text-[#8da29c]">EDUCATION DEMO · NOT FOR REAL DECISIONS</p>
        </div>
      </aside>

      <main className="min-h-[100dvh] md:ml-[246px]">
        <header className="sticky top-0 z-10 border-b border-[#e5e1d6] bg-[rgba(248,246,239,.92)] backdrop-blur-md">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-3.5 sm:px-8 lg:px-10">
            <div className="flex items-center gap-3">
              <div className="brand-mark grid h-9 w-9 place-items-center rounded-xl md:hidden"><Shield size={18} /></div>
              <div>
                <p className="text-xs font-semibold text-[#6d7b77]">Learning workspace <span className="px-1.5 text-[#c1bbaa]">/</span><span className="text-[#283e43]">Model overview</span></p>
                <p className="mt-1 text-[10px] text-[#84908b]">A small, transparent experiment in classification</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-[#d6e5dc] bg-[#eaf3ed] px-3 py-1.5 text-[11px] font-semibold text-[#327257]"><span className="h-1.5 w-1.5 rounded-full bg-[#3f916a]" /> Demo model ready</div>
          </div>
        </header>

        <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-7 sm:px-8 lg:px-10">
          <section id="overview" className="animate-in flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-[740px]">
              <div className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.15em] text-[#377760]"><FlaskConical size={14} /> Model study <span className="text-[#b0aa9b]">·</span> seed {model.seed}</div>
              <h1 className="display-font text-[34px] font-extrabold leading-[1.1] tracking-[-.055em] text-[#20343b] sm:text-[44px]">Can a model spot a<br className="hidden sm:block" /> suspicious transaction?</h1>
              <p className="mt-4 max-w-[640px] text-[14px] leading-6 text-[#687873]">Explore how logistic regression scores patterns in a made-up card dataset. Adjust what counts as “needs review,” inspect the trade-offs, and try a transaction of your own.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={downloadCsv} className="flex items-center gap-2 rounded-xl border border-[#d7d6cc] bg-[#fbfaf5] px-4 py-3 text-xs font-semibold text-[#40544e] transition hover:border-[#9eb8a8] hover:bg-white" data-testid="button-download-csv"><Download size={15} /> Download dataset</button>
              <button type="button" onClick={handleRetrain} disabled={retrain.isPending} className="flex items-center gap-2 rounded-xl bg-[#23765d] px-4 py-3 text-xs font-bold text-white transition hover:bg-[#1b654e] disabled:cursor-wait disabled:opacity-70" data-testid="button-retrain"><RefreshCw size={15} className={retrain.isPending ? 'animate-spin' : ''} /> {retrain.isPending ? 'Training model…' : 'Train another model'}</button>
            </div>
          </section>

          {(retrain.isError || retrain.isSuccess) && <div className={`mt-5 flex items-center gap-2 rounded-xl px-4 py-3 text-xs ${retrain.isError ? 'bg-[#faeae6] text-[#a34132]' : 'bg-[#e5f1e9] text-[#327257]'}`} role="status" data-testid="status-retrain">{retrain.isError ? <AlertTriangle size={15} /> : <Check size={15} />}{retrain.isError ? 'Training did not finish. Your current model and data are unchanged.' : `Fresh model trained with seed ${model.seed}. The displayed dataset has been replaced.`}<button type="button" className="ml-auto font-semibold underline underline-offset-2" onClick={() => retrain.reset()}>Dismiss</button></div>}

          <div className="mt-7 flex items-start gap-3 rounded-2xl border border-[#e7cf9f] bg-[#fcf4e4] px-4 py-3.5 sm:px-5">
            <div className="mt-0.5 text-[#a56e26]"><CircleHelp size={17} /></div>
            <p className="text-xs leading-5 text-[#765b35]"><strong className="font-bold">Practice data, not real card activity.</strong> These {model.observationCount.toLocaleString()} observations are synthetic and generated for learning. Results are illustrative only—not a production model, fraud alert, or financial recommendation.</p>
          </div>

          <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricTile label="Observations" value={model.observationCount.toLocaleString()} detail="Generated transactions in this experiment" accent="blue" />
            <MetricTile label="Fraud examples" value={model.fraudCount.toLocaleString()} detail={`${pct(model.fraudCount / Math.max(1, model.observationCount))} of the synthetic dataset`} accent="amber" />
            <MetricTile label="Train / test" value={`${model.trainCount} / ${model.testCount}`} detail="80% to learn patterns · 20% kept aside" accent="green" />
            <MetricTile label="Model type" value="Logistic" detail={model.algorithm} accent="blue" />
          </section>

          <section id="evaluation" className="mt-9 scroll-mt-24">
            <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="eyebrow">How well did it do?</p>
                <h2 className="display-font mt-1.5 text-[22px] font-extrabold tracking-[-.035em] text-[#20343b]">Test-set performance</h2>
              </div>
              <p className="text-xs text-[#7a8782]">Scored on {model.testCount} held-out transactions</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricTile label="Accuracy" value={pct(metrics.accuracy)} detail="Share of test cases classified correctly" accent="green" />
              <MetricTile label="Precision" value={pct(metrics.precision)} detail="Of reviews, how many were fraud examples?" accent="amber" />
              <MetricTile label="Recall" value={pct(metrics.recall)} detail="Of fraud examples, how many were caught?" accent="blue" />
              <MetricTile label="AUC" value={pct(model.metrics.auc)} detail="How well scores rank fraud above legitimate" accent="green" />
            </div>
            <div className="mt-3 grid gap-3 xl:grid-cols-[1.35fr_.9fr]">
              <article className="panel p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div>
                    <p className="eyebrow">The decision cutoff</p>
                    <h3 className="display-font mt-1.5 text-lg font-extrabold tracking-[-.03em] text-[#20343b]">Choose when to ask for a closer look</h3>
                    <p className="mt-1.5 max-w-[520px] text-xs leading-5 text-[#78847f]">A score above the cutoff is flagged for review. Lower it to catch more fraud examples—but expect more legitimate payments to be flagged too.</p>
                  </div>
                  <div className="rounded-xl bg-[#eff4ed] px-4 py-2.5 text-right">
                    <p className="eyebrow">Current cutoff</p>
                    <p className="mono mt-1 text-[20px] font-medium text-[#267357]" data-testid="text-threshold">{threshold.toFixed(2)}</p>
                  </div>
                </div>
                <div className="mt-5">
                  <div className="mb-2 flex justify-between text-[10px] font-semibold text-[#87918b]"><span>More reviews</span><span>Fewer reviews</span></div>
                  <input aria-label="Decision threshold" type="range" min="0.05" max="0.95" step="0.01" value={threshold} onChange={(event) => updateThreshold(Number(event.target.value))} className="w-full cursor-pointer" data-testid="input-threshold" />
                  <div className="mt-1 flex justify-between text-[10px] text-[#99a19a]"><span>0.05</span><span>0.50</span><span>0.95</span></div>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <ConfusionCell label="Caught fraud" value={metrics.truePositive} tone="green" />
                  <ConfusionCell label="Flagged by mistake" value={metrics.falsePositive} tone="amber" />
                  <ConfusionCell label="Passed correctly" value={metrics.trueNegative} tone="neutral" />
                  <ConfusionCell label="Missed fraud" value={metrics.falseNegative} tone="red" />
                </div>
                <div className="mt-4 flex items-start gap-2 border-t border-[#eeeae0] pt-3 text-[11px] leading-5 text-[#7d8983]"><CircleHelp size={14} className="mt-0.5 shrink-0 text-[#aa8b57]" /><span>These counts recalculate on the held-out test set only. The 80/20 split means the model learns from 80% of the synthetic examples, then we check it on the other 20% it did not train on.</span></div>
              </article>
              <article className="panel p-5 sm:p-6">
                <div className="flex items-start justify-between">
                  <div><p className="eyebrow">At this cutoff</p><h3 className="display-font mt-1.5 text-lg font-extrabold tracking-[-.03em] text-[#20343b]">The trade-off in plain terms</h3></div>
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#f8edd9] text-[#a56e26]"><SlidersHorizontal size={17} /></div>
                </div>
                <div className="mt-5 space-y-4">
                  <Tradeoff label="Sent to review" value={flaggedCount} total={testRows.length} color="#bf8b38" detail={`${flaggedCount} of ${testRows.length} test transactions cross the cutoff.`} />
                  <Tradeoff label="Fraud examples missed" value={recallMisses} total={metrics.truePositive + metrics.falseNegative} color="#b65b49" detail={`${recallMisses} out of ${metrics.truePositive + recallMisses} fraud examples stay below the cutoff.`} />
                </div>
                <div className="mt-5 rounded-xl bg-[#f3f1e9] px-4 py-3 text-[11px] leading-5 text-[#6e7c76]">There is no perfect cutoff: a stricter setting can catch more suspicious patterns, while also sending more everyday activity for review.</div>
              </article>
            </div>
          </section>

          <section className="mt-9 grid items-start gap-4 xl:grid-cols-[.82fr_1.18fr]">
            <article className="panel p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div><p className="eyebrow">Try a made-up example</p><h2 className="display-font mt-1.5 text-[21px] font-extrabold tracking-[-.035em] text-[#20343b]">Score a transaction</h2><p className="mt-1.5 text-xs leading-5 text-[#78847f]">Change the details and ask the trained model for a risk score.</p></div>
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#e5f0e9] text-[#2d7659]"><Sparkles size={18} /></div>
              </div>
              <form onSubmit={submitPrediction} className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Amount" prefix="$" value={form.amount} min="0" max="100000" step="0.01" onChange={(value) => setForm({ ...form, amount: value })} testId="input-prediction-amount" />
                  <Field label="Hour of day" suffix="24h" value={form.hour} min="0" max="23" step="1" onChange={(value) => setForm({ ...form, hour: value })} testId="input-prediction-hour" />
                  <Field label="Distance from usual" suffix="km" value={form.distanceKm} min="0" max="20000" step="1" onChange={(value) => setForm({ ...form, distanceKm: value })} testId="input-prediction-distance" />
                  <Field label="Recent transactions" suffix="count" value={form.recentTransactions} min="0" max="100" step="1" onChange={(value) => setForm({ ...form, recentTransactions: value })} testId="input-prediction-recent" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Toggle checked={form.international} onChange={(checked) => setForm({ ...form, international: checked })} label="International" icon={<Globe2 size={15} />} testId="toggle-international" />
                  <Toggle checked={form.newMerchant} onChange={(checked) => setForm({ ...form, newMerchant: checked })} label="New merchant" icon={<Store size={15} />} testId="toggle-new-merchant" />
                </div>
                <button type="submit" disabled={prediction.isPending} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#23765d] px-4 py-3.5 text-sm font-bold text-white transition hover:bg-[#1b654e] disabled:cursor-wait disabled:opacity-70" data-testid="button-score-transaction"><Sparkles size={16} />{prediction.isPending ? 'Scoring example…' : 'Score this example'}<ChevronRight size={16} /></button>
              </form>
              {prediction.isError && <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#faeae6] px-3 py-2.5 text-xs text-[#a34132]" role="alert" data-testid="status-prediction-error"><AlertTriangle size={14} />Could not score this example. Check the values and try again.</div>}
              {predicted && <div className={`mt-4 rounded-2xl border p-4 ${predicted.decision === 'review' ? 'border-[#efd4ae] bg-[#fcf4e4]' : 'border-[#cce2d3] bg-[#eaf3ed]'}`} data-testid="result-prediction">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">{predicted.decision === 'review' ? <ShieldAlert size={18} className="text-[#a56e26]" /> : <Shield size={18} className="text-[#327257]" />}<div><p className="text-[10px] font-bold uppercase tracking-[.12em] text-[#75827c]">Model API decision · 0.50</p><p className="display-font mt-0.5 text-lg font-extrabold capitalize text-[#243b40]">{predicted.decision === 'review' ? 'Review suggested' : 'Lower risk pattern'}</p></div></div>
                  <span className="mono text-xl font-medium text-[#273c41]">{pct(predicted.score)}</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/80"><div className="h-full rounded-full bg-[#378266] transition-all duration-300" style={{ width: `${Math.max(1, Math.min(100, predicted.score * 100))}%` }} /></div>
                <p className="mt-2 text-[11px] leading-5 text-[#76827b]">Score under your selected cutoff ({threshold.toFixed(2)}): <strong className="font-bold text-[#40574e]">{predicted.score >= threshold ? 'review' : 'clear'}</strong>. This is a model output, not a real-world decision. Algorithm: {predicted.algorithm}.</p>
              </div>}
              {!predicted && !prediction.isPending && <p className="mt-3 text-center text-[10px] leading-4 text-[#9a9f95]">Your example is sent to the demo model with the current dataset seed.</p>}
            </article>

            <section id="transactions" className="scroll-mt-24">
              <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div><p className="eyebrow">Open the sample</p><h2 className="display-font mt-1.5 text-[22px] font-extrabold tracking-[-.035em] text-[#20343b]">Transaction explorer</h2><p className="mt-1 text-xs text-[#7a8782]">Each row includes a model score and its synthetic label.</p></div>
                <button type="button" onClick={downloadCsv} className="flex items-center gap-2 self-start rounded-xl border border-[#d7d6cc] bg-[#fbfaf5] px-3.5 py-2.5 text-xs font-semibold text-[#40544e] transition hover:border-[#9eb8a8] sm:self-auto" data-testid="button-export-transactions"><Download size={14} /> Export CSV</button>
              </div>
              <div className="panel overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-[#eeeae0] p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="relative w-full sm:max-w-[255px]"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9aa49c]" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search ID, category, label…" className="h-10 w-full rounded-xl border border-[#e2dfd5] bg-[#fdfcf8] pl-9 pr-3 text-xs text-[#283e43] outline-none transition placeholder:text-[#a3a79d] focus:border-[#7aa48d] focus:ring-2 focus:ring-[#dcebe1]" data-testid="input-search-transactions" /></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex rounded-xl bg-[#f1efe7] p-1" aria-label="Filter transactions">
                      {(['all', 'review', 'clear'] as FilterMode[]).map((mode) => <button key={mode} type="button" onClick={() => setFilter(mode)} className={`rounded-lg px-3 py-1.5 text-[10px] font-bold capitalize transition ${filter === mode ? 'bg-white text-[#2f7358] shadow-sm' : 'text-[#79857f] hover:text-[#334b43]'}`} data-testid={`button-filter-${mode}`}>{mode === 'all' ? 'All rows' : mode}</button>)}
                    </div>
                    <label className="flex h-9 items-center gap-2 rounded-xl border border-[#e2dfd5] bg-[#fdfcf8] px-2.5 text-[#8b968f]"><ArrowUpDown size={13} /><select value={sort} onChange={(event) => setSort(event.target.value as SortMode)} className="bg-transparent text-[10px] font-semibold text-[#61716a] outline-none" aria-label="Sort rows" data-testid="select-sort-transactions"><option value="risk">Sort: score</option><option value="amount">Sort: amount</option><option value="recent">Sort: recent activity</option></select></label>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left">
                    <thead><tr className="bg-[#f7f5ef] text-[9px] font-bold uppercase tracking-[.12em] text-[#8a958e]"><th className="px-4 py-3">Transaction</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Pattern clues</th><th className="px-4 py-3">Model score</th><th className="px-4 py-3">Model result</th><th className="px-4 py-3">Known label</th></tr></thead>
                    <tbody className="divide-y divide-[#f0ede5]">
                      {visibleRows.map((row) => {
                        const review = row.score >= threshold;
                        return <tr key={row.id} className="transition-colors hover:bg-[#fbfaf5]" data-testid={`row-transaction-${row.id}`}>
                          <td className="px-4 py-3"><p className="mono text-[11px] font-medium text-[#354a4f]">{row.id}</p><p className="mt-1 text-[10px] text-[#97a098]">{row.category}</p></td>
                          <td className="px-4 py-3"><p className="text-xs font-bold text-[#34494b]">{money.format(row.amount)}</p><p className="mt-1 text-[10px] text-[#97a098]">{String(row.hour).padStart(2, '0')}:00</p></td>
                          <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{row.international && <span className="rounded-md bg-[#e7edf0] px-1.5 py-1 text-[9px] font-semibold text-[#526e78]">International</span>}{row.newMerchant && <span className="rounded-md bg-[#f8efde] px-1.5 py-1 text-[9px] font-semibold text-[#9a7138]">New merchant</span>}{!row.international && !row.newMerchant && <span className="text-[10px] text-[#8c9890]">No unusual flags</span>}</div></td>
                          <td className="px-4 py-3"><div className="flex items-center gap-2"><span className="mono w-9 text-[10px] text-[#51645d]">{pct(row.score)}</span><div className="h-1.5 w-[58px] overflow-hidden rounded-full bg-[#e9e8dd]"><div className={`h-full rounded-full ${review ? 'bg-[#c08a39]' : 'bg-[#438569]'}`} style={{ width: `${Math.max(2, row.score * 100)}%` }} /></div></div></td>
                          <td className="px-4 py-3"><span className={`risk-pill ${review ? 'risk-high' : 'risk-low'}`}><span className={`h-1.5 w-1.5 rounded-full ${review ? 'bg-[#b25440]' : 'bg-[#408566]'}`} />{review ? 'Review' : 'Clear'}</span></td>
                          <td className="px-4 py-3"><span className={`text-[10px] font-semibold ${row.actualFraud ? 'text-[#a34e40]' : 'text-[#738179]'}`}>{row.actualFraud ? 'Fraud example' : 'Legitimate'}</span><span className="ml-1.5 text-[9px] text-[#adb0a6]">{row.partition}</span></td>
                        </tr>;
                      })}
                      {visibleRows.length === 0 && <tr><td colSpan={6} className="px-6 py-14 text-center"><div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-xl bg-[#f1efe7] text-[#8b958d]"><Filter size={17} /></div><p className="text-sm font-semibold text-[#455852]">No matching transactions</p><p className="mt-1 text-xs text-[#8b958d]">Try a different search or clear the review filter.</p><button type="button" onClick={() => { setSearch(''); setFilter('all'); }} className="mt-3 text-xs font-bold text-[#327257] underline underline-offset-2" data-testid="button-clear-filters">Clear filters</button></td></tr>}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-col justify-between gap-3 border-t border-[#eeeae0] px-4 py-3 sm:flex-row sm:items-center">
                  <p className="text-[10px] text-[#88938b]" data-testid="text-row-count">Showing {filteredRows.length ? page * pageSize + 1 : 0}–{Math.min((page + 1) * pageSize, filteredRows.length)} of {filteredRows.length} rows · {observations.length.toLocaleString()} total</p>
                  <div className="flex items-center gap-2"><button type="button" onClick={() => setPage((value) => Math.max(0, value - 1))} disabled={page === 0} className="rounded-lg border border-[#e3e0d6] px-3 py-1.5 text-[10px] font-semibold text-[#65736c] disabled:opacity-40" data-testid="button-page-previous">Previous</button><span className="mono text-[10px] text-[#748078]">{page + 1} / {pageCount}</span><button type="button" onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))} disabled={page >= pageCount - 1} className="rounded-lg border border-[#e3e0d6] px-3 py-1.5 text-[10px] font-semibold text-[#65736c] disabled:opacity-40" data-testid="button-page-next">Next</button></div>
                </div>
              </div>
            </section>
          </section>

          <footer className="mt-10 flex flex-col justify-between gap-3 border-t border-[#e4e0d5] pt-5 text-[10px] text-[#8a958e] sm:flex-row sm:items-center">
            <p>Fraud Detection Lab <span className="px-1.5">·</span> Synthetic data for learning, not financial use.</p>
            <p className="flex items-center gap-2"><TrainFront size={13} /> {model.trainCount} training examples <ArrowDown size={11} /> {model.testCount} held-out examples <Clock3 size={13} className="ml-2" /> Seed {model.seed}</p>
          </footer>
        </div>
      </main>
    </div>
  );
}

function ConfusionCell({ label, value, tone }: { label: string; value: number; tone: 'green' | 'amber' | 'neutral' | 'red' }) {
  const styles = tone === 'green' ? 'bg-[#e8f2ec] text-[#33765a]' : tone === 'amber' ? 'bg-[#fbf0df] text-[#9f7133]' : tone === 'red' ? 'bg-[#f8e9e5] text-[#a34d3e]' : 'bg-[#f0f1eb] text-[#5b6c64]';
  return <div className={`rounded-xl px-3 py-2.5 ${styles}`}><p className="mono text-[18px] font-medium">{value}</p><p className="mt-1 text-[9px] font-semibold leading-4">{label}</p></div>;
}

function Tradeoff({ label, value, total, color, detail }: { label: string; value: number; total: number; color: string; detail: string }) {
  const ratio = total > 0 ? (value / total) * 100 : 0;
  return <div><div className="mb-1.5 flex items-baseline justify-between"><p className="text-xs font-bold text-[#42534c]">{label}</p><p className="mono text-[11px] text-[#617169]">{value} <span className="text-[#a0a79f]">/ {total}</span></p></div><div className="h-2 overflow-hidden rounded-full bg-[#efede4]"><div className="h-full rounded-full transition-all duration-300" style={{ width: `${ratio}%`, backgroundColor: color }} /></div><p className="mt-1.5 text-[10px] leading-4 text-[#8a948e]">{detail}</p></div>;
}

function Field({ label, value, min, max, step, prefix, suffix, onChange, testId }: { label: string; value: string; min: string; max: string; step: string; prefix?: string; suffix?: string; onChange: (value: string) => void; testId: string }) {
  return <label className="block"><span className="mb-1.5 block text-[10px] font-semibold text-[#62736b]">{label}</span><span className="flex h-10 items-center rounded-xl border border-[#e2dfd5] bg-[#fdfcf8] px-3 focus-within:border-[#7aa48d] focus-within:ring-2 focus-within:ring-[#dcebe1]">{prefix && <span className="mr-1 text-xs text-[#9ba29a]">{prefix}</span>}<input type="number" required min={min} max={max} step={step} value={value} onChange={(event) => onChange(event.target.value)} className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-[#34494b] outline-none" data-testid={testId} />{suffix && <span className="ml-1 text-[9px] text-[#9ba29a]">{suffix}</span>}</span></label>;
}

function Toggle({ checked, onChange, label, icon, testId }: { checked: boolean; onChange: (checked: boolean) => void; label: string; icon: ReactNode; testId: string }) {
  return <button type="button" onClick={() => onChange(!checked)} aria-pressed={checked} className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${checked ? 'border-[#bad5c4] bg-[#edf5ef] text-[#347458]' : 'border-[#e2dfd5] bg-[#fdfcf8] text-[#7b8780] hover:bg-[#f6f4ed]'}`} data-testid={testId}><span className="flex items-center gap-2">{icon}{label}</span><span className={`h-[18px] w-8 rounded-full p-[2px] transition ${checked ? 'bg-[#438566]' : 'bg-[#d6d8cf]'}`}><span className={`block h-[14px] w-[14px] rounded-full bg-white transition-transform ${checked ? 'translate-x-[14px]' : ''}`} /></span></button>;
}

function ShieldCheckIcon() {
  return <Shield size={12} />;
}

export default App;
