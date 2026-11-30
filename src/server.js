require('dotenv').config();
const { createApp } = require('./app');
const { createDb } = require('./db');

const port = process.env.PORT || 8000;
const db = createDb();
const app = createApp(db);

db.init().then(() => {
  app.listen(port, () => console.log(`Product data service listening on http://localhost:${port}`));
}).catch((e) => { console.error(e); process.exit(1); });