import { Button } from '@/components/ui/Button';
import Textarea from '@/components/ui/Textarea';
import type { MeetingRecord } from '../types';
import { isMeetingClosed } from '../utils';

export function AobSection({ meeting, busy, value, onChange, onSave }: {
  meeting: MeetingRecord;
  busy: string;
  value: string;
  onChange: (value: string) => void;
  onSave: () => void;
}) {
  const closed = isMeetingClosed(meeting);
  return (
    <section className="rounded-2xl border border-ink-200 bg-white p-4">
      <h3 className="text-sm font-bold text-ink-900">Any other business (AOB)</h3>
      {closed ? (
        <p className="mt-2 whitespace-pre-wrap text-sm text-ink-700">{meeting.anyOtherBusiness?.trim() || 'Nothing recorded.'}</p>
      ) : (
        <div className="mt-3 space-y-3">
          <Textarea
            aria-label="Any other business"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            disabled={Boolean(busy)}
          />
          <div className="flex justify-end">
            <Button size="sm" rounded="full" variant="secondary2" disabled={Boolean(busy)} isLoading={busy === 'aob'} onClick={onSave}>Save AOB</Button>
          </div>
        </div>
      )}
    </section>
  );
}
