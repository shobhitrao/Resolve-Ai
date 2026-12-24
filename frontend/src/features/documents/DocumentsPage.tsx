import React, { useEffect, useState } from 'react';
import { FileText, Plus, Search, Trash2, Upload } from 'lucide-react';
import type { Department, DocumentMetaDTO } from '@resolveai/shared-types';
import { useAuth } from '../../app/AuthContext';
import { useRequireAuth } from '../../app/GuestAuthContext';
import { GlassButton } from '../../components/ui/GlassButton';
import { GlassDropdown } from '../../components/ui/GlassDropdown';
import { GlassModal } from '../../components/ui/GlassModal';
import { EmptyState, LoadingSkeleton } from '../../components/ui/States';
import { ApiClientError, api } from '../../lib/api';
import { formatBytes, formatDepartment } from '../../lib/formatters';

export function DocumentsPage() {
  const { user } = useAuth();
  const { isGuest, requireAuth } = useRequireAuth();
  const [docs, setDocs] = useState<DocumentMetaDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all');
  const [uploadOpen, setUploadOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [department, setDepartment] = useState<Department>('it');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canManage =
    user?.role === 'super_admin' || user?.role === 'company_admin' || user?.role === 'manager';

  const loadDocs = async () => {
    try {
      const data = await api.listDocuments();
      setDocs(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDocs();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requireAuth({ actionLabel: 'Upload Document', message: 'Sign in to upload your documents.' })) {
      return;
    }
    if (!file) return;
    setError(null);
    setSubmitting(true);
    try {
      await api.uploadKnowledgeDocument(file, department);
      setFile(null);
      setUploadOpen(false);
      await loadDocs();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to upload document');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteDocument(id);
    await loadDocs();
  };

  const filtered = docs.filter((d) => {
    const matchDept = deptFilter === 'all' || d.department === deptFilter;
    const matchQuery = !search.trim() || d.filename.toLowerCase().includes(search.toLowerCase());
    return matchDept && matchQuery;
  });

  if (loading) return <LoadingSkeleton rows={4} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter documents by filename..."
              className="h-9 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] pr-3 pl-9 text-xs text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            />
          </div>
          <div className="w-44">
            <GlassDropdown
              value={deptFilter}
              onChange={(val) => setDeptFilter(val as 'all' | Department)}
              options={[
                { value: 'all', label: 'All departments' },
                { value: 'it', label: 'IT & Infra' },
                { value: 'hr', label: 'Human Resources' },
                { value: 'data', label: 'Data & BI' },
                { value: 'finance', label: 'Finance' },
                { value: 'sales', label: 'Sales' },
                { value: 'operations', label: 'Operations' },
              ]}
            />
          </div>
        </div>

        {(canManage || isGuest) && (
          <GlassButton
            variant="primary"
            size="sm"
            onClick={() => {
              requireAuth({
                actionLabel: 'Upload Document',
                message: 'Sign in to upload your documents.',
                pendingAction: () => setUploadOpen(true),
              });
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Upload Document
          </GlassButton>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents match your filters"
          description="Upload PDFs, CSVs, XLSX, DOCX, or TXT files to manage company records and power RAG verification."
        />
      ) : (
        <div className="enterprise-surface overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-5 py-3">Filename</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">MIME Type</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Chunks</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Uploaded</th>
                  {canManage && <th className="px-5 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filtered.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[var(--bg-surface-subtle)]">
                    <td className="px-5 py-3.5 font-medium text-[var(--text-primary)]">
                      {doc.filename}
                    </td>
                    <td className="px-4 py-3.5 text-[var(--text-secondary)]">
                      {formatDepartment(doc.department)}
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-[var(--text-muted)]">
                      {doc.mimeType}
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-[var(--text-secondary)]">
                      {formatBytes(doc.sizeBytes)}
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-[var(--text-primary)]">
                      {doc.chunkCount}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-lg border px-2 py-0.5 font-mono-tabular text-[11px] ${
                          doc.status === 'indexed'
                            ? 'border-[var(--status-success)]/25 bg-[var(--status-success)]/10 text-[var(--status-success)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]'
                        }`}
                      >
                        {doc.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono-tabular text-[var(--text-muted)]">
                      {new Date(doc.createdAt).toLocaleDateString()}
                    </td>
                    {canManage && (
                      <td className="px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleDelete(doc.id)}
                          aria-label={`Delete ${doc.filename}`}
                          className="cursor-pointer rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--status-error)]/10 hover:text-[var(--status-error)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <GlassModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Document"
        subtitle="Files are parsed and indexed per department in your isolated tenant"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <GlassDropdown
            label="Department"
            value={department}
            onChange={(val) => setDepartment(val as Department)}
            options={[
              { value: 'it', label: 'IT & Runbooks' },
              { value: 'hr', label: 'HR Policies' },
              { value: 'data', label: 'Data & CSV/XLSX' },
              { value: 'finance', label: 'Finance' },
              { value: 'sales', label: 'Sales' },
              { value: 'operations', label: 'Operations' },
            ]}
          />
          <div>
            <label htmlFor="mgmtFile" className="block text-xs font-medium text-[var(--text-secondary)]">
              Select file
            </label>
            <input
              id="mgmtFile"
              type="file"
              required
              accept=".pdf,.xlsx,.xls,.csv,.docx,.txt,.md"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-1.5 block w-full cursor-pointer rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] p-2 text-xs text-[var(--text-secondary)]"
            />
          </div>
          {error && (
            <div className="rounded-xl border border-[var(--status-error)]/25 bg-[var(--status-error)]/10 px-3 py-2 text-xs text-[var(--status-error)]">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <GlassButton variant="ghost" size="md" onClick={() => setUploadOpen(false)}>
              Cancel
            </GlassButton>
            <GlassButton type="submit" variant="primary" size="md" loading={submitting} disabled={!file}>
              <Upload className="h-3.5 w-3.5" />
              Upload & Index
            </GlassButton>
          </div>
        </form>
      </GlassModal>
    </div>
  );
}
