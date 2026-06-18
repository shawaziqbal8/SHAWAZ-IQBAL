import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { readFileSync } from 'fs';

const config = JSON.parse(readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function run() {
  try {
    await getDocFromServer(doc(db, 'test', 'test'));
    console.log("Read success!");
  } catch (e) {
    console.error("Read failed:", e.message);
  }
}
run();
