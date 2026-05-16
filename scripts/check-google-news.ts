import Database from "better-sqlite3";
import { join } from "path";

const db = new Database(join(__dirname, "..", "db", "trend-radar.db"));
const rows = db.prepare("SELECT id, name, url, active, topic_id FROM sources WHERE type = 'google-news'").all();
console.table(rows);
db.close();
