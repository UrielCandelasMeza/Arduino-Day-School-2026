import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  startAfter,
  getDocs,
  serverTimestamp,
  Timestamp,
  QueryDocumentSnapshot,
  DocumentData,
} from "firebase/firestore";
import { db } from "./firebaseService";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface Reading {
  bpm: number;
  spo2: number;
  temp: number;
  status: string;
  createdAt: Timestamp | null;
}

export interface ReadingInput {
  bpm: number;
  spo2: number;
  temp: number;
  status: string;
}

// ─── Firestore collection ref ─────────────────────────────────────────────────

const COLLECTION = "readings";

// ─── Save a new reading ───────────────────────────────────────────────────────

export async function saveReading(data: ReadingInput): Promise<void> {
  try {
    await addDoc(collection(db, COLLECTION), {
      ...data,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.error("[Firestore] Error al guardar lectura:", err);
  }
}

// ─── Fetch last N readings (oldest→newest for chart rendering) ─────────────

export async function fetchLastReadings(n: number = 40): Promise<Reading[]> {
  try {
    const q = query(
      collection(db, COLLECTION),
      orderBy("createdAt", "desc"),
      limit(n)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Reading).reverse();
  } catch (err) {
    console.error("[Firestore] Error al leer lecturas:", err);
    return [];
  }
}

// ─── Fetch paginated history (newest first) ───────────────────────────────────

export interface HistoryPage {
  readings: Reading[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
}

export async function fetchReadingsPage(
  pageSize: number = 20,
  after?: QueryDocumentSnapshot<DocumentData> | null
): Promise<HistoryPage> {
  try {
    const constraints = after
      ? [orderBy("createdAt", "desc"), startAfter(after), limit(pageSize)]
      : [orderBy("createdAt", "desc"), limit(pageSize)];

    const q = query(collection(db, COLLECTION), ...constraints);
    const snap = await getDocs(q);
    return {
      readings: snap.docs.map((d) => d.data() as Reading),
      lastDoc: snap.docs[snap.docs.length - 1] ?? null,
    };
  } catch (err) {
    console.error("[Firestore] Error al paginar lecturas:", err);
    return { readings: [], lastDoc: null };
  }
}
