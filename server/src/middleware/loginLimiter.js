// In-memory: 10 attempts per 15 minutes for each IP + email. Resets on success.
const attempts = new Map();
const WINDOW = 15 * 60 * 1000;

export default function loginLimiter(req, res, next) {
    const now = Date.now();
    for (const [k, v] of attempts) if (v.until <= now) attempts.delete(k);
    const key = `${req.ip}:${String(req.body?.email || "").trim().toLowerCase()}`;
    const entry = attempts.get(key) || { count: 0, until: now + WINDOW };
    if (entry.count >= 10) {
        return res.status(429).json({ success: false, message: "Too many login attempts. Try again in 15 minutes." });
    }
    entry.count++;
    attempts.set(key, entry);
    res.on("finish", () => { if (res.statusCode < 400) attempts.delete(key); });
    next();
}
