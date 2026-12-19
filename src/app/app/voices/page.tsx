import { requirePageUserId } from "@/lib/auth";
import { PageLayout } from "@/components/client/page-layout";
import { VoiceLibrary } from "@/components/client/voices/voice-library";
import { getVoicesList } from "@/lib/history";

export const dynamic = "force-dynamic";

export default async function VoicesLibraryPage() {
  const userId = await requirePageUserId();
  const voices = await getVoicesList(userId);

  return (
    <PageLayout
      title="Voice Library"
      service="voice_library"
      showSidebar={false}
      voices={voices}
    >
      <VoiceLibrary initialVoices={voices} />
    </PageLayout>
  );
}
