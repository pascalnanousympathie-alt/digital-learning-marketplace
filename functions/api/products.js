const allowedCategories = new Set(["Business","Numérique","Design","Développement"]);

export function escapeLikePattern(value) {
  return String(value).replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) {
    return Response.json({ error: "Database binding DB is not configured." }, { status: 503 });
  }
  const url = new URL(request.url);
  const category = url.searchParams.get("category") || "";
  const search = (url.searchParams.get("q") || "").trim().slice(0, 80);
  const limit = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get("limit") || "20", 10) || 20));
  const offset = Math.max(0, Number.parseInt(url.searchParams.get("offset") || "0", 10) || 0);
  if (category && !allowedCategories.has(category)) {
    return Response.json({ error: "Invalid category." }, { status: 400 });
  }

  const conditions = ["p.status = 'approved'"];
  const values = [];
  if (category) { conditions.push("p.category = ?"); values.push(category); }
  if (search) {
    conditions.push("(p.title LIKE ? ESCAPE '\\' OR p.description LIKE ? ESCAPE '\\')");
    const pattern = "%" + escapeLikePattern(search) + "%";
    values.push(pattern, pattern);
  }
  values.push(limit, offset);
  const sql = `
    SELECT p.id, p.title, p.description, p.category, p.price_mga, p.created_at,
      u.display_name AS seller,
      COALESCE(SUM(CASE WHEN m.media_type = 'video' THEN 1 ELSE 0 END), 0) AS video_count,
      COALESCE(SUM(CASE WHEN m.media_type IN ('pdf','document','ebook') THEN 1 ELSE 0 END), 0) AS document_count,
      COALESCE(SUM(CASE WHEN m.media_type = 'video' THEN m.duration_seconds ELSE 0 END), 0) AS duration_seconds,
      COALESCE(SUM(m.byte_size), 0) AS byte_size
    FROM products p
    JOIN users u ON u.id = p.owner_user_id
    LEFT JOIN media_assets m ON m.product_id = p.id AND m.review_status = 'approved'
    WHERE ${conditions.join(" AND ")}
    GROUP BY p.id
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?`;
  const result = await env.DB.prepare(sql).bind(...values).all();
  return Response.json({ items: result.results || [], limit, offset }, {
    headers: {
      "Cache-Control": "public, max-age=30, s-maxage=60",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
