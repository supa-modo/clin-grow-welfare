import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { TbExternalLink, TbRefresh, TbUpload } from 'react-icons/tb';
import { Button } from '@/components/ui/Button';
import { CenteredDialog } from '@/components/ui/CenteredDialog';
import Input from '@/components/ui/Input';
import { MultiFileUpload } from '@/components/ui/MultiFileUpload';
import { PageHeader } from '@/components/ui/PageHeader';
import { Panel } from '@/components/ui/Panel';
import { SegmentedTabs } from '@/components/ui/SegmentedTabs';
import Select from '@/components/ui/Select';
import { DocumentPageSkeleton } from '@/components/ui/Skeleton';
import { StatusBadge } from '@/components/ui/StatusBadge';
import Textarea from '@/components/ui/Textarea';
import { getApiError } from '@/pages/admin/shared/adminFormatters';
import {
  constitutionApi,
  type ConstitutionContent,
  type ConstitutionSection,
  type ConstitutionVersionsResponse,
} from '@/services/constitution';
import { useAuthStore } from '@/store/auth';
import { useUiStore } from '@/store/uiStore';

const PUBLISH_ROLES = ['SystemAdmin', 'Secretary', 'AssistantSecretary', 'Chairperson'];
const MAX_BYTES = 20 * 1024 * 1024;

type ConstitutionTab = 'current' | 'history' | 'upload';

const dateTime = (value: string) =>
  new Intl.DateTimeFormat('en-KE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Nairobi' }).format(
    new Date(value),
  );

function sectionPrefix(section: ConstitutionSection) {
  if (section.kind === 'article') return `Article ${section.number}`;
  if (section.kind === 'appendix') return `Appendix ${section.number}`;
  return '';
}

/** The constitution as members read it: sections listed on the left, the chosen one on the right. */
function ConstitutionReader({ content }: { content: ConstitutionContent }) {
  const [selectedId, setSelectedId] = useState('');
  const index = Math.max(
    0,
    content.sections.findIndex((section) => section.id === selectedId),
  );
  const section = content.sections[index];
  if (!section)
    return (
      <Panel>
        <p className="py-10 text-center text-sm text-ink-500">This version has no sections.</p>
      </Panel>
    );
  const previous = content.sections[index - 1];
  const next = content.sections[index + 1];

  return (
    <Panel bodyClassName="p-0" className="overflow-hidden">
      <div className="grid lg:grid-cols-[19rem_minmax(0,1fr)]">
        <div className="border-b border-ink-100 p-4 lg:hidden">
          <Select
            label="Section"
            dense={false}
            value={section.id}
            onChange={(event) => setSelectedId(event.target.value)}
            options={content.sections.map((item) => ({
              value: item.id,
              label: [sectionPrefix(item), item.title].filter(Boolean).join(': '),
            }))}
          />
        </div>
        <nav
          aria-label="Sections"
          className="hidden max-h-[38rem] overflow-y-auto border-r border-ink-100 bg-ink-50 p-2 scrollbar-kanban lg:block"
        >
          <ul>
            {content.sections.map((item) => {
              const active = item.id === section.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => setSelectedId(item.id)}
                    className={clsx(
                      'w-full rounded-xl px-3 py-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-600',
                      active ? 'bg-primary-700 text-white' : 'text-ink-800 hover:bg-ink-100',
                    )}
                  >
                    {sectionPrefix(item) ? (
                      <span className={clsx('block text-xs', active ? 'text-primary-100' : 'text-ink-500')}>
                        {sectionPrefix(item)}
                      </span>
                    ) : null}
                    <span className="block text-sm font-semibold">{item.title}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
        <article className="flex min-w-0 flex-col lg:h-[38rem]" key={section.id}>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 scrollbar-kanban sm:px-7">
            <header className="mb-4">
              {sectionPrefix(section) ? (
                <p className="text-sm text-ink-500">{sectionPrefix(section)}</p>
              ) : null}
              <h2 className="text-lg font-bold text-ink-900">{section.title}</h2>
            </header>
            <div className="max-w-3xl space-y-3 text-sm leading-relaxed text-ink-800">
              {section.blocks.map((block, blockIndex) => {
                if (block.type === 'heading')
                  return (
                    <h3 key={blockIndex} className="pt-2 font-bold text-ink-900">
                      {block.number ? `${block.number} ` : ''}
                      {block.text}
                    </h3>
                  );
                if (block.type === 'clause')
                  return (
                    <p key={blockIndex} className="flex gap-3">
                      <span className="w-12 shrink-0 font-semibold tabular-nums text-primary-700">{block.number}</span>
                      <span className="min-w-0">{block.text}</span>
                    </p>
                  );
                if (block.type === 'item' || block.type === 'bullet')
                  return (
                    <p key={blockIndex} className="flex gap-2 pl-15">
                      <span className="shrink-0 text-ink-500">{block.type === 'item' ? `${block.label})` : '•'}</span>
                      <span className="min-w-0">{block.text}</span>
                    </p>
                  );
                return <p key={blockIndex}>{block.text}</p>;
              })}
            </div>
          </div>
          <footer className="flex items-center justify-between gap-3 border-t border-ink-100 px-4 py-3 sm:px-7">
            <Button
              size="sm"
              variant="secondary"
              rounded="full"
              disabled={!previous}
              onClick={() => previous && setSelectedId(previous.id)}
            >
              Previous
            </Button>
            <span className="text-xs text-ink-500">
              {index + 1} of {content.sections.length}
            </span>
            <Button
              size="sm"
              variant="secondary"
              rounded="full"
              disabled={!next}
              onClick={() => next && setSelectedId(next.id)}
            >
              Next
            </Button>
          </footer>
        </article>
      </div>
    </Panel>
  );
}

function Acceptance({ data }: { data: ConstitutionVersionsResponse }) {
  const { members, accepted, pending } = data.acknowledgements;
  const current = data.versions.find((version) => version.isCurrent);
  const percent = members > 0 ? Math.round((accepted / members) * 100) : 0;
  return (
    <Panel className="mb-4">
      <div className="grid items-center gap-x-10 gap-y-4 lg:grid-cols-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-bold text-ink-900">
              {current ? `Version ${current.version}` : 'No version published'}
            </h2>
            {current ? <StatusBadge variant="success">In force</StatusBadge> : null}
          </div>
          {current ? (
            <p className="mt-1 text-sm text-ink-600">
              {current.label ? `${current.label}. ` : ''}Published {dateTime(current.createdAt)}
              {current.uploadedByName ? ` by ${current.uploadedByName}` : ''}
            </p>
          ) : null}
        </div>
        <div>
          <div className="flex items-baseline justify-between gap-4 text-sm">
            <span className="text-ink-600">
              <span className="font-bold text-ink-900">{accepted}</span> of {members} members have accepted it
            </span>
            <span className="font-semibold tabular-nums text-ink-900">{percent}%</span>
          </div>
          <div
            className="mt-2 h-2 overflow-hidden rounded-full bg-ink-100"
            role="progressbar"
            aria-label="Members who have accepted the constitution"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-primary-700" style={{ width: `${percent}%` }} />
          </div>
          {pending > 0 ? (
            <p className="mt-1.5 text-xs text-ink-500">
              {pending} still to accept
            </p>
          ) : null}
          {data.notices ? (
            <p className="mt-1 text-xs text-ink-500">
              Notified: {data.notices.notified} in the app and portal, {data.notices.emailed} by email
            </p>
          ) : null}
        </div>
      </div>
    </Panel>
  );
}

export function ConstitutionVersionsPage() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const canPublish = Boolean(user?.roles?.some((role: string) => PUBLISH_ROLES.includes(role)));
  const toastSuccess = useUiStore((s) => s.toastSuccess);
  const toastError = useUiStore((s) => s.toastError);

  const [tab, setTab] = useState<ConstitutionTab>('current');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [parsed, setParsed] = useState<ConstitutionContent | null>(null);
  const [parsing, setParsing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ['constitution-versions'],
    queryFn: constitutionApi.versions,
  });
  const current = data?.versions.find((version) => version.isCurrent);
  const currentContent = useQuery({
    queryKey: ['constitution-version', current?.id],
    queryFn: () => constitutionApi.version(current!.id),
    enabled: Boolean(current?.id),
  });

  function clearUpload() {
    setFile(null);
    setParsed(null);
    setFileError('');
    setLabel('');
    setNotes('');
  }

  async function chooseFile(files: File[]) {
    const next = files[0];
    if (!next) return;
    setFile(next);
    setParsed(null);
    setFileError('');
    setParsing(true);
    try {
      setParsed(await constitutionApi.preview(next));
    } catch (error) {
      setFileError(getApiError(error));
    } finally {
      setParsing(false);
    }
  }

  async function publish() {
    if (!file || publishing) return;
    setPublishing(true);
    try {
      const version = await constitutionApi.publish({
        file,
        label: label.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      toastSuccess(
        `Version ${version.version} published`,
        version.membersToNotify
          ? `${version.membersToNotify} members are being notified to accept it.`
          : 'Members must accept it before they continue.',
      );
      setConfirmOpen(false);
      clearUpload();
      setTab('current');
      await queryClient.invalidateQueries({ queryKey: ['constitution-versions'] });
    } catch (error) {
      toastError('The constitution could not be published', getApiError(error));
    } finally {
      setPublishing(false);
    }
  }

  const nextVersion = (data?.versions[0]?.version ?? 0) + 1;

  return (
    <div className="pb-6">
      <PageHeader
        title="Constitution"
        subtitle="The version members read and accept."
        actions={
          <>
            <Button
              variant="secondary"
              rounded="full"
              disabled={isFetching}
              onClick={() => void refetch()}
              icon={<TbRefresh className="h-4 w-4" />}
            >
              Refresh
            </Button>
            <Button
              variant="secondary"
              rounded="full"
              disabled={!current}
              onClick={() =>
                void constitutionApi
                  .openCurrentFile()
                  .catch((error) => toastError('The PDF could not be opened', getApiError(error)))
              }
              icon={<TbExternalLink className="h-4 w-4" />}
            >
              Open PDF
            </Button>
          </>
        }
      />

      {isPending ? (
        <div role="status">
          <span className="sr-only">Loading constitution</span>
          <DocumentPageSkeleton />
        </div>
      ) : isError || !data ? (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          The constitution could not be loaded. Use Refresh to try again.
        </p>
      ) : (
        <>
          <Acceptance data={data} />
          <SegmentedTabs<ConstitutionTab>
            aria-label="Constitution"
            className="mb-4 sm:max-w-xl"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'current', label: 'Read' },
              { value: 'history', label: 'Version history', count: data.versions.length },
              ...(canPublish ? [{ value: 'upload' as const, label: 'New version' }] : []),
            ]}
          />

          {tab === 'current' ? (
            currentContent.data ? (
              <ConstitutionReader content={currentContent.data.content} />
            ) : current && currentContent.isPending ? (
              <DocumentPageSkeleton />
            ) : (
              <Panel>
                <p className="py-10 text-center text-sm text-ink-500">
                  {currentContent.isError ? 'The text could not be loaded.' : 'No version has been published yet.'}
                </p>
              </Panel>
            )
          ) : null}

          {tab === 'history' ? (
            <Panel>
              {data.versions.length ? (
                <ol className="divide-y divide-ink-100">
                  {data.versions.map((version) => (
                    <li
                      key={version.id}
                      className="flex flex-wrap items-start justify-between gap-x-8 gap-y-2 py-4 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-sm font-bold text-ink-900">Version {version.version}</h3>
                          {version.isCurrent ? <StatusBadge variant="success">In force</StatusBadge> : null}
                        </div>
                        {version.label ? <p className="mt-0.5 text-sm text-ink-700">{version.label}</p> : null}
                        {version.notes ? <p className="mt-1.5 text-sm text-ink-600">{version.notes}</p> : null}
                      </div>
                      <div className="text-xs text-ink-500 sm:text-right">
                        <p>{dateTime(version.createdAt)}</p>
                        {version.uploadedByName ? <p className="mt-0.5">{version.uploadedByName}</p> : null}
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="py-10 text-center text-sm text-ink-500">No version has been published yet.</p>
              )}
            </Panel>
          ) : null}

          {tab === 'upload' && canPublish ? (
            <div className="space-y-4">
              <Panel
                title="Upload the approved PDF"
                description="Check how it reads before you publish it."
              >
                <MultiFileUpload
                  accept=".pdf,application/pdf"
                  acceptedTypesLabel="One PDF, up to 20 MB."
                  multiple={false}
                  maxFiles={1}
                  maxBytes={MAX_BYTES}
                  disabled={parsing || publishing}
                  onSelect={(files) => void chooseFile(files)}
                  onRemove={clearUpload}
                  items={
                    file
                      ? [
                          {
                            id: 'constitution',
                            name: file.name,
                            size: file.size,
                            status: parsing ? 'uploading' : fileError ? 'error' : 'complete',
                            error: fileError || undefined,
                            removable: !parsing && !publishing,
                          },
                        ]
                      : []
                  }
                />
                {parsing ? (
                  <p role="status" className="mt-3 text-sm text-ink-600">
                    Reading the PDF...
                  </p>
                ) : null}
                {parsed ? (
                  <div className="mt-5 border-t border-ink-100 pt-5">
                    <div className="grid gap-4 lg:grid-cols-2">
                      <Input
                        label="Version name"
                        placeholder={`Version ${nextVersion}${parsed.dateLine ? `, ${parsed.dateLine}` : ''}`}
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                      />
                      <Textarea
                        label="What changed"
                        rows={2}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                      />
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm text-ink-600">
                        {parsed.stats.sections} sections and {parsed.stats.clauses} clauses found
                      </p>
                      <Button
                        rounded="full"
                        icon={<TbUpload className="h-4 w-4" />}
                        onClick={() => setConfirmOpen(true)}
                      >
                        Publish version {nextVersion}
                      </Button>
                    </div>
                  </div>
                ) : null}
              </Panel>
              {parsed ? <ConstitutionReader content={parsed} /> : null}
            </div>
          ) : null}
        </>
      )}

      <CenteredDialog
        open={confirmOpen}
        title={`Publish version ${nextVersion}`}
        description={
          <>
            Every member must read and accept this version before using the app or portal again.
            {data?.acknowledgements.accepted
              ? ` The ${data.acknowledgements.accepted} acceptances of the current version are cleared.`
              : ''}{' '}
            All members are notified by email and in the portal and app. Mobile app users also get a phone notification. This cannot be undone.
          </>
        }
        confirmLabel="Publish"
        tone="danger"
        loading={publishing}
        loadingText="Publishing..."
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => void publish()}
      />
    </div>
  );
}
