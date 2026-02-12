module.exports = async (req, res) => {
  res.status(200).json({ ok: true, service: "v3v3-push-vercel" });
};
