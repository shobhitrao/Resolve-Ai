import React, { useEffect, useState } from 'react';
import { Database, FileText, FolderDown, Sparkles, Trash2, Upload } from 'lucide-react';
import type { Department, DocumentMetaDTO } from '@resolveai/shared-types';
import { useAuth } from '../../app/AuthContext';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassDropdown } from '../../components/ui/GlassDropdown';
import { GlassSurface } from '../../components/ui/GlassSurface';
import { ApiClientError, api } from '../../lib/api';
import { formatBytes, formatDepartment } from '../../lib/formatters';
import type { NavRoute } from '../../components/AppShell';

export function KnowledgePage({ onNavigate }: { onNavigate?: (route: NavRoute) => void }) {
  const { user } = useAuth();
  const { isGuest, requireAuth } = useRequireAuth();
  const [docs, setDocs] = useState<DocumentMetaDTO[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [department, setDepartment] = useState<Department>('it');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const canUpload =
    user?.role === 'super_admin' || user?.role === 'company_admin' || user?.role === 'manager';

  const loadDocs = async () => {
    const data = await api.listDocuments();
    setDocs(data);
  };

  useEffect(() => {
    void loadDocs();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth({ actionLabel: 'Upload Knowledge Source', message: 'Sign in to upload your documents.' })) {
      return;
    }
    if (!selectedFile) return;
    setError(null);
    setSubmitting(true);
    try {
      await api.uploadKnowledgeDocument(selectedFile, department);
      setSelectedFile(null);
      await loadDocs();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to ingest document');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSeedPack = async () => {
    requireAuth({
      actionLabel: 'Load Sample Enterprise Pack',
      message: 'Sign in to index documents into your workspace.',
      confirmAfterAuth: true,
      pendingAction: async () => {
        setError(null);
        setSeeding(true);
        try {
          await api.seedSampleDocuments();
          await loadDocs();
        } catch (err) {
          setError(err instanceof ApiClientError ? err.message : 'Unable to seed sample pack');
        } finally {
          setSeeding(false);
        }
      },
    });
  };

  const handleDelete = async (id: string) => {
    await api.deleteDocument(id);
    await loadDocs();
  };

  const totalChunks = docs.reduce((acc, d) => acc + d.chunkCount, 0);

  return (
    <div className="space-y-5">
      <GlassSurface variant="glass" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Hybrid Qdrant Knowledge Base
            </div>
            <div className="text-xs text-[var(--text-muted)]">
              {docs.length} indexed sources ·{' '}
              <span className="font-mono-tabular text-[var(--text-primary)]">{totalChunks}</span>{' '}
              dense + BM25 vector chunks
            </div>
          </div>
        </div>
        {onNavigate && (
          <GlassButton variant="secondary" size="sm" onClick={() => onNavigate('workspace')}>
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            Query in AI Workspace
          </GlassButton>
        )}
      </GlassSurface>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="enterprise-surface space-y-5 rounded-2xl p-6 xl:col-span-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Upload Knowledge Source
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Index PDF, Excel, CSV, DOCX, or Markdown files into tenant-isolated Qdrant
            </p>
          </div>

          {!canUpload && !isGuest ? (
            <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] p-3 text-xs text-[var(--text-muted)]">
              Managers and Company Admins can upload and index company documents.
            </div>
          ) : (
            <>
              <form onSubmit={handleUpload} className="space-y-4">
                <GlassDropdown
                  label="Department"
                  value={department}
                  onChange={(val) => setDepartment(val as Department)}
                  options={[
                    { value: 'it', label: 'IT & Runbooks' },
                    { value: 'hr', label: 'HR Policies' },
                    { value: 'data', label: 'Data & Sales CSV/XLSX' },
                    { value: 'finance', label: 'Finance' },
                    { value: 'sales', label: 'Sales' },
                    { value: 'operations', label: 'Operations' },
                  ]}
                />

                <div>
                  <label
                    htmlFor="docFile"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Document file (max 10 MB)
                  </label>
                  <input
                    id="docFile"
                    type="file"
                    required
                    accept=".pdf,.xlsx,.xls,.csv,.docx,.txt,.md"
                    onClick={(e) => {
                      if (isGuest) {
                        e.preventDefault();
                        requireAuth({
                          actionLabel: 'Upload Document',
                          message: 'Sign in to upload your documents.',
                        });
                      }
                    }}
                    onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                    className="mt-1.5 block w-full cursor-pointer rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-2 text-xs text-[var(--text-secondary)] file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-[var(--accent-primary)] file:px-3 file:py-1 file:text-xs file:font-medium file:text-white"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-3 py-2 text-xs text-[var(--status-error)]">
                    {error}
                  </div>
                )}

                <GlassButton
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={submitting}
                  disabled={!selectedFile}
                  className="w-full"
                >
                  <Upload className="h-4 w-4" />
                  {submitting ? 'Chunking & indexing...' : 'Upload & index'}
                </GlassButton>
              </form>

              <div className="border-t border-[var(--border-hairline)] pt-4">
                <GlassButton
                  variant="secondary"
                  size="sm"
                  loading={seeding}
                  onClick={() => void handleSeedPack()}
                  className="w-full"
                >
                  <FolderDown className="h-4 w-4" />
                  {seeding ? 'Indexing sample pack...' : 'Load sample enterprise pack (IT, HR, CSV)'}
                </GlassButton>
              </div>
            </>
          )}
        </div>

        <div className="enterprise-surface rounded-2xl p-6 xl:col-span-8">
          <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Tenant Document Index
              </h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Vector embeddings scoped exclusively to your workspace ID
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              {docs.length} files
            </span>
          </div>

          <div className="mt-4 divide-y divide-[var(--border-hairline)]">
            {docs.length === 0 ? (
              <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                No documents indexed yet. Upload a file or load the sample enterprise pack.
              </div>
            ) : (
              docs.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="h-4 w-4 shrink-0 text-[var(--accent-primary)]" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {doc.filename}
                      </div>
                      <div className="font-mono-tabular text-xs text-[var(--text-muted)]">
                        {formatDepartment(doc.department)} · {formatBytes(doc.sizeBytes)} ·{' '}
                        {doc.chunkCount} chunks
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-lg border px-2 py-0.5 font-mono-tabular text-[11px] ${
                        doc.status === 'indexed'
                          ? 'border-[var(--status-success)]/25 bg-[var(--status-success)]/10 text-[var(--status-success)]'
                          : doc.status === 'failed'
                            ? 'border-[var(--status-error)]/25 bg-[var(--status-error)]/10 text-[var(--status-error)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
                      }`}
                    >
                      {doc.status}
                    </span>
                    {canUpload && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(doc.id)}
                        title="Remove document record"
                        aria-label={`Remove ${doc.filename}`}
                        className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] transition-colors hover:bg-[var(--status-error)]/10 hover:text-[var(--status-error)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
