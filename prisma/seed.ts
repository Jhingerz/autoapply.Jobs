import { PrismaClient, AutomationMode, SourceStatus } from "@prisma/client";
const prisma = new PrismaClient();

async function main() {
  const email = process.env.SEED_USER_EMAIL || "candidate@example.com";
  const authUid = process.env.SEED_USER_AUTH_UID || "local-owner-uid";
  const user = await prisma.user.upsert({ where: { authUid }, update: { email }, create: { authUid, email } });

  await prisma.candidateProfile.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      yearsExperience: 8,
      domains: ["Marketing Automation","CRM","Customer Lifecycle Management","Retention Marketing","Email Marketing","SMS Marketing","WhatsApp Marketing","Push Notifications","RCS","Customer Segmentation","Customer Journey Orchestration","Marketing Analytics","Campaign Optimization","Marketing Attribution","Deliverability","API Integrations","REST APIs","Webhooks","SQL"],
      platforms: ["Klaviyo","Netcore Cloud","Salesforce Marketing Cloud","HubSpot","MoEngage","Mailchimp","Omnisend","ActiveCampaign"],
      verifiedAchievements: [
        { id: "ach-wayfarer", title: "Way.com India Wayfarer Award", metricSummary: "Awarded Way.com India Wayfarer Award.", verified: true },
        { id: "ach-ceo-2025", title: "CEO Recognition Award 2025", metricSummary: "Recipient of CEO Recognition Award 2025.", verified: true },
        { id: "ach-rev", title: "Marketing Automation Revenue Growth", metricSummary: "Improved marketing automation revenue performance from approximately 225K baseline during May/June to 500K by October through segmentation, triggers and journey optimization.", verified: true }
      ],
      preferredTitles: ["Marketing Automation Manager","CRM Manager","Lifecycle Marketing Manager","Retention Marketing Manager","Head of Marketing Automation","Marketing Operations Manager","Customer Engagement Manager","Senior Marketing Automation Specialist","Marketing Automation Lead","Senior CRM Specialist","CRM Automation Lead","Lifecycle Marketing Lead","Senior Email Marketing Specialist","Retention Marketing Specialist","MarTech Specialist","Marketing Technology Specialist","Salesforce Marketing Cloud Specialist","Klaviyo Specialist","Customer Lifecycle Specialist"],
      approvedLocations: ["Remote — India","Remote — Worldwide","International Remote (Accepting India)","Delhi NCR","Chandigarh","Mohali","Panchkula"],
      verifiedFieldsMap: { yearsExperience: true, domains: true, platforms: true, achievements: true }
    }
  });

  await prisma.automationSettings.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id, mode: AutomationMode.APPROVAL_REQUIRED, timezone: "Asia/Kolkata", cronScheduleUtc: "30 1 * * *", maxJobAgeDays: 10 }
  });

  const defaultSources = [
    { adapterKey: "himalayas", displayName: "Himalayas Public API", configJson: {} },
    { adapterKey: "remotive", displayName: "Remotive Public API", configJson: {} },
    { adapterKey: "remoteok", displayName: "RemoteOK Public Feed", configJson: {} },
    { adapterKey: "wwr", displayName: "We Work Remotely RSS", configJson: {} },
    { adapterKey: "greenhouse", displayName: "Greenhouse Public Boards", configJson: { boardTokens: ["klaviyo", "hubspot", "braze", "iterable", "attentive"] } },
    { adapterKey: "lever", displayName: "Lever Public Postings", configJson: { boardTokens: ["moengage", "clevertap", "netcorecloud"] } },
    { adapterKey: "ashby", displayName: "Ashby Public Boards", configJson: { boardTokens: ["customerio", "posthog", "resend"] } },
    { adapterKey: "workable", displayName: "Workable Public Widgets", configJson: { boardTokens: [] } },
    { adapterKey: "linkedin", displayName: "LinkedIn (Alert / Manual Import)", configJson: {}, status: SourceStatus.BLOCKED },
    { adapterKey: "indeed", displayName: "Indeed (Alert / Manual Import)", configJson: {}, status: SourceStatus.BLOCKED },
    { adapterKey: "naukri", displayName: "Naukri (Alert / Manual Import)", configJson: {}, status: SourceStatus.BLOCKED },
    { adapterKey: "wellfound", displayName: "Wellfound (Alert / Manual Import)", configJson: {}, status: SourceStatus.BLOCKED }
  ];

  for (const src of defaultSources) {
    await prisma.jobSource.upsert({
      where: { userId_adapterKey: { userId: user.id, adapterKey: src.adapterKey } },
      update: {},
      create: { userId: user.id, adapterKey: src.adapterKey, displayName: src.displayName, configJson: src.configJson, status: src.status ?? SourceStatus.CONNECTED }
    });
  }
  console.log("Seeded Autopilot Career AI for", email);
}
main().finally(() => prisma.$disconnect());
