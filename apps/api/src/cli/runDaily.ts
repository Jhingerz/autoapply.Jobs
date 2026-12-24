import { prisma } from "../lib/prisma";
import { runDailyPipelineForUser } from "../scheduler/dailyPipeline";
async function main() {
  for (const u of await prisma.user.findMany()) {
    const res = await runDailyPipelineForUser(u.id, "CLOUD_CRON");
    console.log(u.email, res.status, { discovered: res.discoveredCount, strong: res.strongMatchCount, submitted: res.submittedCount });
  }
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
