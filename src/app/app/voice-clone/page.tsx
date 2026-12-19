import { requirePageUserId } from "@/lib/auth";
import { PageLayout } from "@/components/client/page-layout";
import { VoiceCloneStudio } from "@/components/client/voices/voice-clone-studio";
import { getVoicesList } from "@/lib/history";

export const dynamic = "force-dynamic";

export default async function VoiceClonePage() {
  const userId = await requirePageUserId();
  const voices = await getVoicesList(userId);

  return (
    <PageLayout
      title="Voice Clone"
      service="voice_clone"
      showSidebar={false}
      voices={voices}
    >
      <VoiceCloneStudio />
    </PageLayout>
  );
}
