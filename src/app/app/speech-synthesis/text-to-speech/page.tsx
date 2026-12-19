import { requirePageUserId } from "@/lib/auth";
import { PageLayout } from "@/components/client/page-layout";
import { TextToSpeechEditor } from "@/components/client/speech-synthesis/text-to-speech-editor";
import { getHistoryItems, getVoicesList } from "@/lib/history";

export const dynamic = "force-dynamic";

export default async function TextToSpeechPage() {
  const userId = await requirePageUserId();
  const service = "mono_v1" as const;
  const [historyItems, voices] = await Promise.all([
    getHistoryItems(service, userId),
    getVoicesList(userId),
  ]);

  return (
    <PageLayout
      title="Text to Speech"
      service={service}
      showSidebar={true}
      historyItems={historyItems}
      voices={voices}
    >
      <TextToSpeechEditor service={service} />
    </PageLayout>
  );
}
