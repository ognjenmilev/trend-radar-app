import Database from "better-sqlite3";
import { mkdirSync } from "fs";
import { dirname, join } from "path";

const DB_PATH = process.env.DB_PATH || join(__dirname, "trend-radar.db");
mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

const SOURCES = [
  // --- AI (6) ---
  { name: "MIT Technology Review - AI", url: "https://www.technologyreview.com/feed/", type: "rss", category: "AI" },
  { name: "Ars Technica - AI", url: "https://feeds.arstechnica.com/arstechnica/technology-lab", type: "rss", category: "AI" },
  { name: "The Verge - AI", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml", type: "rss", category: "AI" },
  { name: "OpenAI Blog", url: "https://openai.com/blog/rss.xml", type: "rss", category: "AI" },
  { name: "Hacker News - Best", url: "https://hnrss.org/best", type: "rss", category: "AI" },
  { name: "VentureBeat - AI", url: "https://venturebeat.com/category/ai/feed/", type: "rss", category: "AI" },

  // --- B2B SaaS (6) ---
  { name: "SaaStr Blog", url: "https://www.saastr.com/feed/", type: "rss", category: "B2B SaaS" },
  { name: "TechCrunch", url: "https://techcrunch.com/feed/", type: "rss", category: "B2B SaaS" },
  { name: "The Pragmatic Engineer", url: "https://newsletter.pragmaticengineer.com/feed", type: "rss", category: "B2B SaaS" },
  { name: "Wired - Business", url: "https://www.wired.com/feed/category/business/latest/rss", type: "rss", category: "B2B SaaS" },
  { name: "Crunchbase News", url: "https://news.crunchbase.com/feed/", type: "rss", category: "B2B SaaS" },
  { name: "Product Hunt - Tech", url: "https://www.producthunt.com/feed", type: "rss", category: "B2B SaaS" },

  // --- Marketing (6) ---
  { name: "Ahrefs Blog", url: "https://ahrefs.com/blog/feed/", type: "rss", category: "Marketing" },
  { name: "Copyblogger", url: "https://copyblogger.com/feed/", type: "rss", category: "Marketing" },
  { name: "Search Engine Land", url: "https://searchengineland.com/feed", type: "rss", category: "Marketing" },
  { name: "Moz Blog", url: "https://moz.com/blog/feed", type: "rss", category: "Marketing" },
  { name: "Search Engine Journal", url: "https://www.searchenginejournal.com/feed/", type: "rss", category: "Marketing" },
  { name: "Social Media Examiner", url: "https://www.socialmediaexaminer.com/feed/", type: "rss", category: "Marketing" },

  // --- Compliance (6) ---
  { name: "SEC Press Releases", url: "https://www.sec.gov/news/pressreleases.rss", type: "rss", category: "Compliance" },
  { name: "NIST News", url: "https://www.nist.gov/news-events/news/rss.xml", type: "rss", category: "Compliance" },
  { name: "Schneier on Security", url: "https://www.schneier.com/feed/", type: "rss", category: "Compliance" },
  { name: "Krebs on Security", url: "https://krebsonsecurity.com/feed/", type: "rss", category: "Compliance" },
  { name: "Compliance Week", url: "https://www.complianceweek.com/rss", type: "rss", category: "Compliance" },
  { name: "Data Protection Report", url: "https://www.dataprotectionreport.com/feed/", type: "rss", category: "Compliance" },

  // --- Fintech (6) ---
  { name: "Finextra", url: "https://www.finextra.com/rss/headlines.aspx", type: "rss", category: "Fintech" },
  { name: "Tearsheet", url: "https://tearsheet.co/feed/", type: "rss", category: "Fintech" },
  { name: "Finovate", url: "https://finovate.com/feed/", type: "rss", category: "Fintech" },
  { name: "Pymnts", url: "https://www.pymnts.com/feed/", type: "rss", category: "Fintech" },
  { name: "CoinDesk", url: "https://www.coindesk.com/arc/outboundfeeds/rss/", type: "rss", category: "Fintech" },
  { name: "Banking Dive", url: "https://www.bankingdive.com/feeds/news/", type: "rss", category: "Fintech" },

  // --- Compliance & legal-focused (15) ---
  { name: "JD Supra - Compliance", url: "https://www.jdsupra.com/topics/compliance/feed/", type: "rss", category: "Compliance" },
  { name: "JD Supra - Data Privacy", url: "https://www.jdsupra.com/topics/data-privacy/feed/", type: "rss", category: "Compliance" },
  { name: "Compliance Week", url: "https://www.complianceweek.com/rss", type: "rss", category: "Compliance" },
  { name: "SEC Press Releases", url: "https://www.sec.gov/news/pressreleases.rss", type: "rss", category: "Compliance" },
  { name: "FTC Press Releases", url: "https://www.ftc.gov/feeds/press-release.xml", type: "rss", category: "Compliance" },
  { name: "FINRA News", url: "https://www.finra.org/media-center/newsreleases/rss.xml", type: "rss", category: "Compliance" },
  { name: "HHS News", url: "https://www.hhs.gov/about/news/index.html", type: "rss", category: "Compliance" },
  { name: "The Record", url: "https://therecord.media/feed", type: "rss", category: "Cybersecurity" },
  { name: "BleepingComputer", url: "https://www.bleepingcomputer.com/feed/", type: "rss", category: "Cybersecurity" },
  { name: "Bank Info Security", url: "https://www.bankinfosecurity.com/rss-feeds", type: "rss", category: "Cybersecurity" },
  { name: "Above the Law", url: "https://abovethelaw.com/feed/", type: "rss", category: "Legal" },
  { name: "Law360", url: "https://www.law360.com/rss", type: "rss", category: "Legal" },
  { name: "StateScoop", url: "https://statescoop.com/feed/", type: "rss", category: "GovTech" },
  { name: "EdScoop", url: "https://edscoop.com/feed/", type: "rss", category: "EdTech" },
  { name: "Healthcare IT News", url: "https://www.healthcareitnews.com/home/feed", type: "rss", category: "Healthcare" },

  // --- Expansion batch (54 new) ---

  // AI (+11)
  { name: "Anthropic News", url: "https://www.anthropic.com/news/rss.xml", type: "rss", category: "AI" },
  { name: "Google DeepMind", url: "https://deepmind.google/blog/rss.xml", type: "rss", category: "AI" },
  { name: "Hugging Face Blog", url: "https://huggingface.co/blog/feed.xml", type: "rss", category: "AI" },
  { name: "MarkTechPost", url: "https://www.marktechpost.com/feed/", type: "rss", category: "AI" },
  { name: "Import AI (Jack Clark)", url: "https://jack-clark.net/feed/", type: "rss", category: "AI" },
  { name: "Latent Space", url: "https://www.latent.space/feed", type: "rss", category: "AI" },
  { name: "Simon Willison", url: "https://simonwillison.net/atom/everything/", type: "rss", category: "AI" },
  { name: "AI News", url: "https://www.artificialintelligence-news.com/feed/", type: "rss", category: "AI" },
  { name: "Machine Learning Mastery", url: "https://machinelearningmastery.com/feed/", type: "rss", category: "AI" },
  { name: "Google AI Blog", url: "https://blog.google/technology/ai/rss/", type: "rss", category: "AI" },
  { name: "Microsoft AI Blog", url: "https://blogs.microsoft.com/ai/feed/", type: "rss", category: "AI" },

  // B2B SaaS (+5)
  { name: "Intercom Blog", url: "https://www.intercom.com/blog/feed/", type: "rss", category: "B2B SaaS" },
  { name: "Tomasz Tunguz", url: "https://tomtunguz.com/index.xml", type: "rss", category: "B2B SaaS" },
  { name: "Lenny's Newsletter", url: "https://www.lennysnewsletter.com/feed", type: "rss", category: "B2B SaaS" },
  { name: "SaaS Academy", url: "https://www.saasacademy.com/blog/rss.xml", type: "rss", category: "B2B SaaS" },
  { name: "For Entrepreneurs", url: "https://www.forentrepreneurs.com/feed/", type: "rss", category: "B2B SaaS" },

  // Marketing (+6)
  { name: "HubSpot Marketing Blog", url: "https://blog.hubspot.com/marketing/rss.xml", type: "rss", category: "Marketing" },
  { name: "Neil Patel Blog", url: "https://neilpatel.com/blog/feed/", type: "rss", category: "Marketing" },
  { name: "SparkToro", url: "https://sparktoro.com/blog/feed/", type: "rss", category: "Marketing" },
  { name: "Marketoonist", url: "https://marketoonist.com/feed", type: "rss", category: "Marketing" },
  { name: "Seth Godin's Blog", url: "https://seths.blog/feed/", type: "rss", category: "Marketing" },
  { name: "ChiefMartec", url: "https://www.chiefmartec.com/feed/", type: "rss", category: "Marketing" },

  // Compliance / Privacy (+3)
  { name: "Future of Privacy Forum", url: "https://fpf.org/feed/", type: "rss", category: "Compliance" },
  { name: "GDPR.eu", url: "https://gdpr.eu/feed/", type: "rss", category: "Compliance" },
  { name: "FCPA Blog", url: "https://fcpablog.com/feed/", type: "rss", category: "Compliance" },

  // Fintech (+5)
  { name: "FintechNews.org", url: "https://fintechnews.org/feed/", type: "rss", category: "Fintech" },
  { name: "The Fintech Times", url: "https://thefintechtimes.com/feed/", type: "rss", category: "Fintech" },
  { name: "Crowdfund Insider", url: "https://www.crowdfundinsider.com/feed/", type: "rss", category: "Fintech" },
  { name: "Payments Dive", url: "https://www.paymentsdive.com/feeds/news/", type: "rss", category: "Fintech" },
  { name: "Bank Director", url: "https://www.bankdirector.com/feed/", type: "rss", category: "Fintech" },

  // Cybersecurity (+11)
  { name: "Dark Reading", url: "https://www.darkreading.com/rss.xml", type: "rss", category: "Cybersecurity" },
  { name: "The Hacker News", url: "https://feeds.feedburner.com/TheHackersNews", type: "rss", category: "Cybersecurity" },
  { name: "CISA Advisories", url: "https://www.cisa.gov/cybersecurity-advisories/all.xml", type: "rss", category: "Cybersecurity" },
  { name: "CISA News", url: "https://www.cisa.gov/news.xml", type: "rss", category: "Cybersecurity" },
  { name: "SecurityWeek", url: "https://www.securityweek.com/feed/", type: "rss", category: "Cybersecurity" },
  { name: "Threatpost", url: "https://threatpost.com/feed/", type: "rss", category: "Cybersecurity" },
  { name: "WeLiveSecurity (ESET)", url: "https://www.welivesecurity.com/feed/", type: "rss", category: "Cybersecurity" },
  { name: "DataBreachToday", url: "https://www.databreachtoday.com/rss-feeds", type: "rss", category: "Cybersecurity" },
  { name: "Infosecurity Magazine", url: "https://www.infosecurity-magazine.com/rss/news/", type: "rss", category: "Cybersecurity" },
  { name: "CyberScoop", url: "https://cyberscoop.com/feed/", type: "rss", category: "Cybersecurity" },
  { name: "SANS Internet Storm Center", url: "https://isc.sans.edu/rssfeed.xml", type: "rss", category: "Cybersecurity" },

  // Legal / eDiscovery (+4)
  { name: "eDiscovery Today", url: "https://ediscoverytoday.com/feed/", type: "rss", category: "Legal" },
  { name: "Law360 Cybersecurity & Privacy", url: "https://www.law360.com/cybersecurity-privacy/rss", type: "rss", category: "Legal" },
  { name: "Legal IT Insider", url: "https://www.legaltechnology.com/feed/", type: "rss", category: "Legal" },
  { name: "EDRM", url: "https://www.edrm.net/feed/", type: "rss", category: "Legal" },

  // Healthcare (+3)
  { name: "HIPAA Journal", url: "https://www.hipaajournal.com/feed/", type: "rss", category: "Healthcare" },
  { name: "Fierce Healthcare", url: "https://www.fiercehealthcare.com/rss.xml", type: "rss", category: "Healthcare" },
  { name: "Healthcare Finance News", url: "https://www.healthcarefinancenews.com/home/feed", type: "rss", category: "Healthcare" },

  // GovTech (+1)
  { name: "FedScoop", url: "https://fedscoop.com/feed/", type: "rss", category: "GovTech" },

  // EdTech (+5)
  { name: "EdSurge", url: "https://www.edsurge.com/articles_rss", type: "rss", category: "EdTech" },
  { name: "Campus Technology", url: "https://campustechnology.com/rss-feeds/all-articles.aspx", type: "rss", category: "EdTech" },
  { name: "Inside Higher Ed", url: "https://www.insidehighered.com/rss.xml", type: "rss", category: "EdTech" },
  { name: "Education Dive", url: "https://www.educationdive.com/feeds/news/", type: "rss", category: "EdTech" },
  { name: "K-12 Dive", url: "https://www.k12dive.com/feeds/news/", type: "rss", category: "EdTech" },
];

const exists = db.prepare("SELECT 1 FROM sources WHERE url = ?");
const insert = db.prepare(`
  INSERT INTO sources (name, url, type, category, active)
  VALUES (@name, @url, @type, @category, 1)
`);

const seed = db.transaction(() => {
  let inserted = 0;
  for (const source of SOURCES) {
    if (exists.get(source.url)) continue;
    insert.run(source);
    inserted++;
  }
  return inserted;
});

const inserted = seed();
const total = (db.prepare("SELECT COUNT(*) as n FROM sources").get() as { n: number }).n;

console.log(`✓ Inserted ${inserted} new sources (${total} total in table)`);

const byCat = db.prepare("SELECT category, COUNT(*) as n FROM sources GROUP BY category").all() as {
  category: string;
  n: number;
}[];

for (const row of byCat) {
  console.log(`  - ${row.category}: ${row.n} feeds`);
}

db.close();
