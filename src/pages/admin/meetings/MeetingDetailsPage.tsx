import { useParams } from "react-router-dom";
import { StateBlock } from "@/pages/admin/shared/adminUi";
import { useMeetingCeremony } from "./hooks/useMeetingCeremony";
import { MeetingControlRoom } from "./components/MeetingControlRoom";

export function MeetingDetailsPage() {
  const { meetingId } = useParams();
  return meetingId ? (
    <MeetingWorkspace key={meetingId} meetingId={meetingId} />
  ) : (
    <StateBlock error="Meeting not found" />
  );
}

function MeetingWorkspace({ meetingId }: { meetingId: string }) {
  const ceremony = useMeetingCeremony(meetingId);
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 bg-white">
      <StateBlock
        loading={ceremony.loading && !ceremony.selectedMeeting}
        error={ceremony.error}
        loadingVariant="detail"
      />
      {!ceremony.error && ceremony.selectedMeeting ? (
        <MeetingControlRoom ceremony={ceremony} />
      ) : null}
    </div>
  );
}
