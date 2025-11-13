import { SubmissionRoot } from "@/components/submission/submission-root";
import { auth } from "@/lib/auth";

export default async function Home() {
  const session = await auth();
  return <SubmissionRoot initialSession={session} />;
}
