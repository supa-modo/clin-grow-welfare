import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { TbFileText, TbRefresh, TbUpload, TbEye } from 'react-icons/tb';
import { PageHeader } from '@/components/ui/PageHeader';
import { DocumentPageSkeleton, StatCardsSkeleton } from '@/components/ui/Skeleton';
import { Button } from '@/components/ui/Button';
import { FileUpload } from '@/components/ui/FileUpload';
import Input from '@/components/ui/Input';
import Textarea from '@/components/ui/Textarea';
import { Modal } from '@/components/ui/Modal';
import { useUiStore } from '@/store/uiStore';
import { getApiError } from '@/pages/admin/shared/adminFormatters';
import { useAuthStore } from '@/store/auth';
import { constitutionApi, type ConstitutionContent, type ConstitutionSection } from '@/services/constitution';

const PUBLISH_ROLES = ['SystemAdmin', 'Secretary', 'AssistantSecretary', 'Chairperson'];
const MAX_BYTES = 20 * 1024 * 1024;

const dateTime = (value: string) =>
  new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(new Date(value));

function SectionView({ section }: { section: ConstitutionSection }) {
  const heading = section.kind === 'article' ? `Article ${section.number} · ${section.title}` : section.kind === 'appendix' ? `Appendix ${section.number} · ${section.title}` : section.title;
  return (
    <details className="group border-b border-slate-100 last:border-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50">
        <span>{heading}</span>
        <span className="text-xs font-normal text-slate-400">{section.blocks.length} blocks</span>
      </summary>
      <div className="space-y-2 px-5 pb-4 text-[0.875rem] leading-6 text-slate-700">
        {section.blocks.map((block, index) => {
          if (block.type === 'heading') return <p key={index} className="pt-2 font-semibold text-primary-800">{block.number ? `${block.number} ` : ''}{block.text}</p>;
          if (block.type === 'clause') return <p key={index} className="flex gap-3"><span className="w-14 shrink-0 font-medium text-slate-500">{block.number}</span><span>{block.text}</span></p>;
          if (block.type === 'item') return <p key={index} className="flex gap-2 pl-16"><span className="text-slate-500">{block.label})</span><span>{block.text}</span></p>;
          if (block.type === 'bullet') return <p key={index} className="flex gap-2 pl-16"><span className="text-slate-400">•</span><span>{block.text}</span></p>;
          return <p key={index}>{block.text}</p>;
        })}
      </div>
    </details>
  );
}

function ContentPreview({ content }: { content: ConstitutionContent }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
        <p className="text-sm font-semibold text-slate-900">{content.title}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          {[content.dateLine, `${content.stats.sections} sections`, `${content.stats.clauses} numbered clauses`, `${content.stats.words.toLocaleString()} words`].filter(Boolean).join(' · ')}
        </p>
      </div>
      {content.sections.map((section) => <SectionView key={section.id} section={section} />)}
    </div>
  );
}

export function ConstitutionVersionsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const canPublish = Boolean(user?.roles?.some((role: string) => PUBLISH_ROLES.includes(role)));
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);

  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [parsed, setParsed] = useState<ConstitutionContent | null>(null);
  const [parsing, setParsing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const { data, isPending, isError, isFetching, refetch } = useQuery({ queryKey: ['constitution-versions'], queryFn: constitutionApi.versions });
  const current = data?.versions.find((v) => v.isCurrent);
  const currentContent = useQuery({
    queryKey: ['constitution-version', current?.id],
    queryFn: () => constitutionApi.version(current!.id),
    enabled: Boolean(current?.id),
  });

  async function chooseFile(files: FileList) {
    const next = files[0];
    setParsed(null);
    if (!next) return;
    if (next.type !== 'application/pdf') {
      toastError('PDF required', 'Upload the constitution as a PDF file.');
      return;
    }
    if (next.size > MAX_BYTES) {
      toastError('File too large', 'The constitution PDF must be 20 MB or less.');
      return;
    }
    setFile(next);
    setParsing(true);
    try {
      setParsed(await constitutionApi.preview(next));
    } catch (error) {
      setFile(null);
      toastError('Could not read the PDF', getApiError(error));
    } finally {
      setParsing(false);
    }
  }

  async function publish() {
    if (!file || publishing) return;
    setPublishing(true);
    try {
      const version = await constitutionApi.publish({ file, label: label.trim() || undefined, notes: notes.trim() || undefined });
      toastSuccess(
        `Version ${version.version} published`,
        `${version.acknowledgementsCleared} acknowledgement${version.acknowledgementsCleared === 1 ? '' : 's'} cleared. Members must accept the new version before using the portal or app.`,
      );
      setConfirmOpen(false);
      setFile(null);
      setParsed(null);
      setLabel('');
      setNotes('');
      await queryClient.invalidateQueries({ queryKey: ['constitution-versions'] });
    } catch (error) {
      toastError('Could not publish the constitution', getApiError(error));
    } finally {
      setPublishing(false);
    }
  }

  const acks = data?.acknowledgements;

  return (
    <div>
      <PageHeader
        title="Constitution"
        description="The version members must read and accept, and the history of uploaded versions"
        actions={<>
          <Button variant="secondary" disabled={!current} onClick={() => void constitutionApi.openCurrentFile().catch((e) => toastError('Could not open the PDF', getApiError(e)))} icon={<TbEye />}>Open current PDF</Button>
          <Button variant="secondary" disabled={isFetching} onClick={() => void refetch()} icon={<TbRefresh />}>Refresh</Button>
        </>}
      />

      {isPending ? (
        <div className="space-y-5" role="status">
          <span className="sr-only">Loading constitution</span>
          <StatCardsSkeleton count={3} className="lg:grid-cols-3" />
          <DocumentPageSkeleton />
        </div>
      ) : isError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">Unable to load the constitution. Use Refresh to try again.</div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-5">
            <section className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Current version</p>
                <p className="mt-1 text-lg font-bold text-slate-900">{current ? `Version ${current.version}` : 'None'}</p>
                <p className="mt-0.5 truncate text-xs text-slate-500">{current?.label}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Members who have accepted it</p>
                <p className="mt-1 text-lg font-bold text-green-700">{acks?.accepted ?? 0} <span className="text-sm font-medium text-slate-400">of {acks?.members ?? 0}</span></p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">Still to accept</p>
                <p className="mt-1 text-lg font-bold text-amber-600">{acks?.pending ?? 0}</p>
              </div>
            </section>

            <section>
              <h2 className="mb-2 text-sm font-semibold text-slate-800">How members see the current version</h2>
              <p className="mb-3 text-xs text-slate-500">The app and portal show these parsed sections. Open a section to check the wording.</p>
              {currentContent.data ? <ContentPreview content={currentContent.data.content} /> : currentContent.isPending ? <DocumentPageSkeleton /> : <p className="text-sm text-slate-500">No parsed content yet.</p>}
            </section>
          </div>

          <aside className="space-y-5">
            {canPublish ? (
              <section className="rounded-xl border border-slate-200 bg-white p-4">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800"><TbUpload /> Upload a new version</h2>
                <p className="mt-1 mb-3 text-xs leading-5 text-slate-500">
                  Upload the approved PDF. It is parsed into sections first so you can check it. Publishing makes it the version in force and clears every member's acknowledgement, so all members must read and accept it again.
                </p>
                <FileUpload accept=".pdf,application/pdf" disabled={parsing || publishing} onFiles={(files) => void chooseFile(files)} />
                {file && <p className="mt-2 truncate text-xs text-slate-600">{file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB</p>}
                {parsing && <p role="status" className="mt-2 text-xs text-slate-500">Reading the PDF…</p>}
                {parsed && (
                  <div className="mt-3 space-y-3">
                    <p className="rounded-lg bg-green-50 p-2 text-xs text-green-800">
                      Read {parsed.stats.sections} sections and {parsed.stats.clauses} clauses. Check the preview below before publishing.
                    </p>
                    <Input label="Version label (optional)" placeholder={`Version ${(data?.versions[0]?.version ?? 0) + 1}${parsed.dateLine ? ` · ${parsed.dateLine}` : ''}`} value={label} onChange={(e) => setLabel(e.target.value)} />
                    <Textarea label="What changed (optional)" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
                    <Button className="w-full" onClick={() => setConfirmOpen(true)} icon={<TbUpload />}>Publish version</Button>
                  </div>
                )}
              </section>
            ) : (
              <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">The Chairperson, Secretary, Assistant Secretary or a system administrator can upload a new version.</p>
            )}

            <section className="rounded-xl border border-slate-200 bg-white">
              <h2 className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-800">Version history</h2>
              <ul>
                {data?.versions.map((version) => (
                  <li key={version.id} className="flex gap-3 border-b border-slate-100 px-4 py-3 last:border-0">
                    <TbFileText className="mt-0.5 shrink-0 text-slate-400" />
                    <div className="min-w-0 text-xs">
                      <p className="font-semibold text-slate-800">
                        Version {version.version}{version.isCurrent && <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-[0.75rem] font-semibold text-green-700">In force</span>}
                      </p>
                      <p className="mt-0.5 text-slate-500">{version.label}</p>
                      <p className="mt-0.5 text-slate-400">{dateTime(version.createdAt)}{version.uploadedByName ? ` · ${version.uploadedByName}` : ''}</p>
                      {version.version > 1 && <p className="mt-0.5 text-slate-400">{version.acknowledgementsCleared} acknowledgements cleared</p>}
                      {version.notes && <p className="mt-1 text-slate-600">{version.notes}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </aside>

          {parsed && (
            <section className="xl:col-span-2">
              <h2 className="mb-2 text-sm font-semibold text-slate-800">Preview of the upload</h2>
              <ContentPreview content={parsed} />
            </section>
          )}
        </div>
      )}

      <Modal
        open={confirmOpen}
        title="Publish the new constitution?"
        subtitle="This cannot be undone from the portal."
        onClose={() => { if (!publishing) setConfirmOpen(false); }}
        footer={<div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={publishing} onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button variant="red" isLoading={publishing} onClick={() => void publish()}>Publish and clear acknowledgements</Button>
        </div>}
      >
        <p className="text-sm leading-6 text-slate-700">
          The new version becomes the one in force. All {acks?.accepted ?? 0} member acknowledgements will be cleared, and every member will be asked to read and accept the new version the next time they open the app or portal. Members are notified.
        </p>
      </Modal>
    </div>
  );
}
