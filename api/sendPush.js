const admin = require("firebase-admin");

function getAdmin() {
  if (!admin.apps.length) {
    const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_B64;
    if (!b64) throw new Error("Missing env FIREBASE_SERVICE_ACCOUNT_B64");

    const json = JSON.parse(Buffer.from(b64, "base64").toString("utf8"));

    admin.initializeApp({
      credential: admin.credential.cert(json),
    });
  }
  return admin;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "method-not-allowed" });
  }

  try {
    const { title, body } = req.body || {};
    if (!title || !body) {
      return res.status(400).json({ ok: false, error: "invalid-argument" });
    }

    const auth = req.headers.authorization || "";
    const m = auth.match(/^Bearer (.+)$/);
    if (!m) return res.status(401).json({ ok: false, error: "unauthenticated" });

    const idToken = m[1];
    const a = getAdmin();

    const decoded = await a.auth().verifyIdToken(idToken);
    const uid = decoded.uid;

    const doc = await a.firestore().collection("users").doc(uid).get();
    const isAdmin = doc.exists && doc.get("isAdmin") === true;
    if (!isAdmin) return res.status(403).json({ ok: false, error: "permission-denied" });

    const message = {
      topic: "todos",
      notification: { title: String(title), body: String(body) },
      data: { title: String(title), body: String(body) },
      android: {
        priority: "high",
        notification: { channelId: "bolao_notificacoes_v2", sound: "default" },
      },
      apns: { payload: { aps: { sound: "default" } } },
    };

    const messageId = await a.messaging().send(message);
    return res.status(200).json({ ok: true, messageId });
  } catch (err) {
    console.error("sendPush error:", err);
    return res.status(500).json({ ok: false, error: "internal", message: String(err?.message || err) });
  }
};
