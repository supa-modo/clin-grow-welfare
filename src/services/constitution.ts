import { api } from './api';

export type ConstitutionBlock =
  | { type: 'heading'; number?: string; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'clause'; number: string; text: string }
  | { type: 'bullet'; text: string }
  | { type: 'item'; label: string; text: string };

export type ConstitutionSection = {
  id: string;
  kind: 'preamble' | 'article' | 'appendix';
  number?: string;
  title: string;
  blocks: ConstitutionBlock[];
};

export type ConstitutionContent = {
  title: string;
  dateLine?: string;
  subtitle: string[];
  sections: ConstitutionSection[];
  stats: { sections: number; clauses: number; words: number };
};

export type ConstitutionVersionSummary = {
  id: string;
  version: number;
  title: string;
  label: string;
  notes: string | null;
  fileName: string;
  sizeBytes: number;
  isCurrent: boolean;
  acknowledgementsCleared: number;
  uploadedBy: string | null;
  uploadedByName?: string | null;
  createdAt: string;
  dateLine: string | null;
  stats: ConstitutionContent['stats'];
};

export type ConstitutionVersionsResponse = {
  versions: ConstitutionVersionSummary[];
  acknowledgements: { members: number; accepted: number; pending: number };
  /** Members told about the version in force. Missing for versions published before this was recorded. */
  notices?: { members: number; notified: number; emailed: number } | null;
};

export const constitutionApi = {
  versions: async () => (await api.get<ConstitutionVersionsResponse>('/constitution/versions')).data,
  version: async (id: string) =>
    (await api.get<{ version: ConstitutionVersionSummary & { content: ConstitutionContent } }>(`/constitution/versions/${id}`)).data.version,
  preview: async (file: File) => {
    const body = new FormData();
    body.append('file', file);
    return (await api.post<{ content: ConstitutionContent }>('/constitution/preview', body, { timeout: 60000 })).data.content;
  },
  publish: async (input: { file: File; title?: string; label?: string; notes?: string }) => {
    const body = new FormData();
    body.append('file', input.file);
    if (input.title) body.append('title', input.title);
    if (input.label) body.append('label', input.label);
    if (input.notes) body.append('notes', input.notes);
    body.append('confirm', 'true');
    return (await api.post<{ version: ConstitutionVersionSummary & { membersToNotify?: number } }>('/constitution/versions', body, { timeout: 60000 })).data.version;
  },
  openCurrentFile: async () => {
    const response = await api.get<Blob>('/constitution/file', { responseType: 'blob', timeout: 60000 });
    const url = URL.createObjectURL(response.data);
    window.open(url, '_blank', 'noopener');
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  },
};
