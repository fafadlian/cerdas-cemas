// Storage for real rooms, in Firebase Realtime Database. See store-local.js
// for what each method means.
//
// rooms/CODE/
//   host, createdAt     who made the room, and when
//   state               the shared room, written by the host (JSON text)
//   private             the host's own notes, answers included (JSON text)
//   members/UID         {name, joinedAt}, written by each player
//   online/UID          true while that phone or TV is connected
//   answers/STEP/UID    {value, at}, written once by each player
//
// state and private are JSON text because the database drops nulls and empty
// lists, and because one text value always arrives complete.
import { firebaseConfig } from "./firebase-config.js";

const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";
const LETTERS = "BCDFGHJKLMNPQRSTVWXZ"; // no vowels, so no accidental words
export const CODE_LENGTH = 4;

// ?emulator uses Firebase's test server on this machine instead of the real one.
const emulator = location.hostname === "localhost" && new URLSearchParams(location.search).has("emulator");
export const isConfigured = emulator || Boolean(firebaseConfig);

let link = null;

/** Loads Firebase and signs in without an account. Runs once per page. */
function connect() {
  link ??= (async () => {
    const [app, auth, db] = await Promise.all(["app", "auth", "database"].map((n) => import(`${SDK}firebase-${n}.js`)));
    const config = emulator ? { apiKey: "demo", projectId: "demo-cerdas-cemas", databaseURL: "http://localhost:9000/?ns=demo-cerdas-cemas" } : firebaseConfig;
    const fire = app.initializeApp(config);
    const signIn = auth.getAuth(fire);
    const base = db.getDatabase(fire);
    if (emulator) {
      auth.connectAuthEmulator(signIn, "http://localhost:9099", { disableWarnings: true });
      db.connectDatabaseEmulator(base, "localhost", 9000);
    }
    // Reuses the same anonymous identity after a refresh, so players can rejoin.
    await signIn.authStateReady();
    const user = signIn.currentUser ?? (await auth.signInAnonymously(signIn)).user;
    return { db, base, uid: user.uid };
  })();
  link.catch(() => (link = null)); // lets the next tap try again
  return link;
}

/** Makes a new room and returns its code. */
export async function createRoom() {
  const { db, base, uid } = await connect();
  for (let attempt = 0; attempt < 6; attempt++) {
    const picks = crypto.getRandomValues(new Uint32Array(CODE_LENGTH));
    const code = [...picks].map((n) => LETTERS[n % LETTERS.length]).join("");
    const room = db.ref(base, `rooms/${code}`);
    const taken = await db.get(db.child(room, "createdAt"));
    // Rooms older than a day are leftovers; the rules let anyone clear them.
    if (taken.exists()) {
      if (Date.now() - taken.val() < 25 * 3600 * 1000) continue;
      await db.remove(room);
    }
    try {
      await db.set(room, { host: uid, createdAt: db.serverTimestamp() });
      return code;
    } catch { /* someone took the code a moment ago: try another */ }
  }
  throw new Error("no free code");
}

/**
 * Opens a room. Returns null if there is no room with this code.
 * With `viewer` (the TV screen) it only reads the shared state: it never acts
 * as the host or a player, even in a browser that is also one of them.
 */
export async function openRoom(code, { viewer = false } = {}) {
  const { db, base, uid } = await connect();
  const at = (path) => db.ref(base, `rooms/${code}/${path}`);
  const host = (await db.get(at("host"))).val();
  if (!host) return null;
  const isHost = !viewer && host === uid;

  let offset = 0;
  const stops = [];
  const watch = (ref, fn) => {
    const stop = db.onValue(ref, (snap) => fn(snap.val()), (e) => console.warn("stopped reading", e.code));
    stops.push(stop);
    return stop;
  };
  watch(db.ref(base, ".info/serverTimeOffset"), (ms) => (offset = ms ?? 0));

  let resume = null;
  if (isHost) {
    const [state, mine] = await Promise.all([db.get(at("state")), db.get(at("private"))]);
    if (state.exists() && mine.exists()) resume = { room: JSON.parse(state.val()), mine: JSON.parse(mine.val()) };
  }
  const member = await db.get(at(`members/${uid}`));
  // A TV marks itself connected too, so the host knows it is there. Not when a
  // player uses the same browser: they would share one mark.
  const marks = !viewer || !member.exists();
  let lastMine = "";
  let left = false;

  const store = {
    graceMs: 1200,
    now: () => Date.now() + offset,
    later(ms, fn) {
      const timer = setTimeout(fn, ms);
      return () => clearTimeout(timer);
    },
    async join({ id, name }) {
      await db.set(at(`members/${id}`), { name, joinedAt: db.serverTimestamp() });
    },
    watchRoom: (fn) => watch(at("state"), (text) => fn(text ? JSON.parse(text) : null)),
    watchMembers: (fn) => watch(at("members"), (all) => fn(all ?? {})),
    watchOnline: (fn) => watch(at("online"), (all) => fn(new Set(Object.keys(all ?? {})))),
    async submit(stepId, playerId, value) {
      await db.set(at(`answers/${stepId}/${playerId}`), { value, at: db.serverTimestamp() });
    },
    async myAnswer(stepId, playerId) {
      return (await db.get(at(`answers/${stepId}/${playerId}/value`))).val() ?? undefined;
    },
    watchAnswers: (stepId, fn) => watch(at(`answers/${stepId}`), (all) => fn(all ?? {})),
    async updateRoom(room, mine) {
      if (left) return;
      const notes = JSON.stringify(mine);
      const change = { state: JSON.stringify(room) };
      if (notes !== lastMine) change.private = lastMine = notes;
      await db.update(at(""), change);
    },
    /** fn(true or false) as this phone gains or loses its connection. */
    watchConnection: (fn) => watch(db.ref(base, ".info/connected"), async (yes) => {
      fn(Boolean(yes));
      if (!yes || left || !marks) return;
      // Asks the server to clear the mark by itself if this phone drops off.
      await db.onDisconnect(at(`online/${uid}`)).remove();
      if (!left) await db.set(at(`online/${uid}`), true);
    }),
    /** Leaves the room. When the host leaves, the room is deleted. */
    async leave() {
      left = true;
      stops.forEach((stop) => stop());
      if (!marks) return;
      await db.onDisconnect(at(`online/${uid}`)).cancel();
      if (viewer) return db.remove(at(`online/${uid}`));
      if (isHost) return db.remove(at(""));
      await db.update(at(""), { [`members/${uid}`]: null, [`online/${uid}`]: null });
    },
  };
  return { store, code, uid, hostId: host, isHost, resume, joinedAs: viewer ? null : member.val()?.name ?? null };
}
