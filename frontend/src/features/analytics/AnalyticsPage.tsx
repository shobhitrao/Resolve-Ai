import React, { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnomalyReportDTO, ClassifyProblemDTO, DocumentMetaDTO } from '@resolveai/shared-types';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassDropdown } from '../../components/ui/GlassDropdown';
import { ErrorState, LoadingSkeleton } from '../../components/ui/States';
import { ApiClientError, api } from '../../lib/api';
import { formatDepartment } from '../../lib/formatters';

export function AnalyticsPage() {
  const { requireAuth } = useRequireAuth();
  const [report, setReport] = useState<AnomalyReportDTO | null>(null);
  const [datasets, setDatasets] = useState<DocumentMetaDTO[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [sampleText, setSampleText] = useState(
    'WireGuard relay nodes throwing TLS handshake timeouts on port 443',
  );
  const [classification, setClassification] = useState<ClassifyProblemDTO | null>(null);
  const [classifying, setClassifying] = useState(false);

  const loadAnalytics = async (datasetName?: string) => {
    setError(null);
    setLoading(true);
    try {
      const [data, docs] = await Promise.all([
        api.getAnomalies(undefined, datasetName || undefined),
        api.listDocuments().catch(() => [] as DocumentMetaDTO[]),
      ]);
      const csvDocs = docs.filter((d) => /\.(csv|xlsx)$/i.test(d.filename));
      setDatasets(csvDocs);
      if (!datasetName && data.source) {
        setSelectedDataset(data.source);
      }
      setReport(data);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to reach ML Analytics Engine');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnalytics();
  }, []);

  const handleClassify = async (e: React.FormEvent) => {
    e.preventDefault();
    requireAuth({
      actionLabel: 'Classify Problem (ML)',
      message: 'Sign in to generate predictions.',
      pendingAction: async () => {
        setClassifying(true);
        try {
          const res = await api.classifyProblem(sampleText);
          setClassification(res);
        } catch (err) {
          setError(err instanceof ApiClientError ? err.message : 'Classification failed');
        } finally {
          setClassifying(false);
        }
      },
    });
  };

  const seriesPoints = report?.series ?? [];
  const lastActual = seriesPoints[seriesPoints.length - 1];
  const chartData = [
    ...seriesPoints.map((p, idx) => ({
      label: p.label,
      actual: p.value,
      forecast: idx === seriesPoints.length - 1 ? p.value : (null as number | null),
    })),
    ...(report?.forecast.map((f) => ({
      label: f.label,
      actual: null as number | null,
      forecast: f.predictedValue,
    })) ?? []),
  ];

  return (
    <div className="space-y-5">
      {error && <ErrorState message={error} onRetry={() => void loadAnalytics()} />}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : (
        report && (
          <>
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="enterprise-surface rounded-2xl p-5">
                <div className="text-xs font-medium text-[var(--text-muted)]">Dataset source</div>
                <div className="mt-3 truncate text-lg font-semibold text-[var(--text-primary)]">
                  {report.source}
                </div>
                <div className="mt-2 text-xs text-[var(--text-muted)]">Metric: {report.metric}</div>
              </div>
              <div className="enterprise-surface rounded-2xl p-5">
                <div className="text-xs font-medium text-[var(--text-muted)]">Mean value</div>
                <div className="mt-3 font-mono-tabular text-[28px] leading-none font-semibold text-[var(--text-primary)]">
                  {report.summary.mean}
                </div>
                <div className="mt-2 font-mono-tabular text-xs text-[var(--text-muted)]">
                  Std dev {report.summary.stdDev}
                </div>
              </div>
              <div className="enterprise-surface rounded-2xl p-5">
                <div className="text-xs font-medium text-[var(--text-muted)]">
                  Detected anomalies
                </div>
                <div className="mt-3 font-mono-tabular text-[28px] leading-none font-semibold text-[var(--status-warning)]">
                  {report.summary.anomalyCount}
                </div>
                <div className="mt-2 font-mono-tabular text-xs text-[var(--text-muted)]">
                  Across {report.summary.count} periods
                </div>
              </div>
              <div className="enterprise-surface rounded-2xl p-5">
                <div className="text-xs font-medium text-[var(--text-muted)]">Next forecast</div>
                <div className="mt-3 font-mono-tabular text-[28px] leading-none font-semibold text-[var(--accent-primary)]">
                  {report.forecast[0]?.predictedValue ?? lastActual?.value ?? '-'}
                </div>
                <div className="mt-2 text-xs text-[var(--text-muted)]">XGBoost horizon +1</div>
              </div>
            </section>

            <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="enterprise-surface rounded-2xl p-6 xl:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                      Anomaly Detection &amp; XGBoost Forecast
                    </h2>
                    <p className="mt-1 text-xs text-[var(--text-muted)]">
                      Actual series (blue) and 3-step predicted trajectory (purple dashed)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {datasets.length > 0 && (
                      <div className="w-56">
                        <GlassDropdown
                          value={selectedDataset}
                          onChange={(val) => {
                            setSelectedDataset(val);
                            void loadAnalytics(val);
                          }}
                          options={datasets.map((d) => ({
                            value: d.filename,
                            label: d.filename,
                          }))}
                        />
                      </div>
                    )}
                    <GlassButton
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        requireAuth({
                          actionLabel: 'Refresh ML Prediction',
                          message: 'Sign in to generate predictions.',
                          confirmAfterAuth: true,
                          pendingAction: () => loadAnalytics(selectedDataset),
                        });
                      }}
                    >
                      Refresh ML Run
                    </GlassButton>
                  </div>
                </div>

                <div className="mt-6 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border-hairline)"
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                        axisLine={{ stroke: 'var(--border-hairline)' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ stroke: 'rgba(88, 139, 255, 0.35)', strokeWidth: 1.5 }}
                        contentStyle={{
                          backgroundColor: 'var(--bg-surface-elevated)',
                          borderColor: 'var(--border-strong)',
                          borderRadius: '12px',
                          color: 'var(--text-primary)',
                          fontSize: '12px',
                          boxShadow: 'var(--glass-shadow)',
                        }}
                        labelStyle={{ color: 'var(--text-primary)', fontWeight: 600, marginBottom: '2px' }}
                        itemStyle={{ color: 'var(--text-secondary)' }}
                      />
                      <Line
                        type="monotone"
                        dataKey="actual"
                        name="Actual"
                        stroke="#588BFF"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="forecast"
                        name="XGBoost Forecast"
                        stroke="#9270FF"
                        strokeDasharray="5 5"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="enterprise-surface space-y-4 rounded-2xl p-6 xl:col-span-4">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Flagged Anomalies
                  </h2>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Isolation Forest &amp; Z-score alerts
                  </p>
                </div>

                <div className="divide-y divide-[var(--border-hairline)]">
                  {report.anomalies.length === 0 ? (
                    <div className="py-6 text-xs text-[var(--text-muted)]">
                      No anomalies detected
                    </div>
                  ) : (
                    report.anomalies.map((a) => (
                      <div key={a.label} className="flex items-center justify-between py-3 text-xs">
                        <div>
                          <div className="font-medium text-[var(--text-primary)]">{a.label}</div>
                          <div className="font-mono-tabular text-[var(--text-muted)]">
                            z-score {a.zScore}
                          </div>
                        </div>
                        <span className="font-mono-tabular font-semibold text-[var(--status-warning)]">
                          {a.value}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </section>
          </>
        )
      )}

      <section className="enterprise-surface rounded-2xl p-6">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">
          Scikit-learn Department Classifier
        </h2>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          Test TF-IDF + LogisticRegression problem routing across enterprise domains
        </p>

        <form onSubmit={handleClassify} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            required
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            className="h-10 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
          />
          <GlassButton type="submit" variant="primary" size="md" loading={classifying}>
            Classify
          </GlassButton>
        </form>

        {classification && (
          <div className="mt-4 flex flex-wrap items-center gap-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-4 text-xs">
            <div>
              Predicted:{' '}
              <span className="font-semibold text-[var(--text-primary)]">
                {formatDepartment(classification.predictedDepartment)}
              </span>
            </div>
            <div className="font-mono-tabular text-[var(--accent-primary)]">
              Confidence: {classification.confidencePct}%
            </div>
            <div className="font-mono-tabular text-[var(--text-muted)]">
              Validation accuracy: {classification.modelValidationAccuracyPct}%
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
