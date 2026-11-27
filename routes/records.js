const express = require("express");
const { query } = require("../db");

const router = express.Router();
const editableFields = ["title", "category", "description", "status"];
const allowedStatuses = ["Pending", "In progress", "Completed"];
const fieldRules = {
  title: { label: "Title", min: 3, max: 80 },
  category: { label: "Category", min: 2, max: 40 },
  description: { label: "Description", min: 5, max: 300 }
};
const recordColumns = "id, title, category, description, status";

function parseId(value) {
  if (!/^\d+$/.test(value)) {
    return null;
  }

  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

function validateRecord(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object." };
  }

  const record = {};
  for (const field of editableFields) {
    if (typeof body[field] !== "string") {
      const rule = fieldRules[field];
      return {
        error: rule
          ? `${rule.label} must have ${rule.min} to ${rule.max} characters.`
          : "Status must be Pending, In progress or Completed."
      };
    }

    record[field] = field === "status" ? body[field] : body[field].trim();
  }

  for (const [field, rule] of Object.entries(fieldRules)) {
    const length = record[field].length;
    if (length < rule.min || length > rule.max) {
      return { error: `${rule.label} must have ${rule.min} to ${rule.max} characters.` };
    }
  }

  if (!allowedStatuses.includes(record.status)) {
    return { error: "Status must be Pending, In progress or Completed." };
  }

  return { record };
}

router.get("/", async (req, res, next) => {
  try {
    const result = await query(
      `SELECT ${recordColumns} FROM records ORDER BY id`
    );
    res.status(200).json(result.rows);
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ message: "ID must be a positive whole number." });
  }

  try {
    const result = await query(
      `SELECT ${recordColumns} FROM records WHERE id = ?`,
      [id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Record not found." });
    }
    return res.status(200).json(result.rows[0]);
  } catch (error) {
    return next(error);
  }
});

router.post("/", async (req, res, next) => {
  const { record, error } = validateRecord(req.body);
  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const result = await query(
      `INSERT INTO records (title, category, description, status)
       VALUES (?, ?, ?, ?)
       RETURNING ${recordColumns}`,
      [record.title, record.category, record.description, record.status]
    );
    return res.status(201).json(result.rows[0]);
  } catch (databaseError) {
    return next(databaseError);
  }
});

router.put("/:id", async (req, res, next) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ message: "ID must be a positive whole number." });
  }

  const { record, error } = validateRecord(req.body);
  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const result = await query(
      `UPDATE records
       SET title = ?, category = ?, description = ?, status = ?
       WHERE id = ?
       RETURNING ${recordColumns}`,
      [record.title, record.category, record.description, record.status, id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Record not found." });
    }
    return res.status(200).json(result.rows[0]);
  } catch (databaseError) {
    return next(databaseError);
  }
});

router.delete("/:id", async (req, res, next) => {
  const id = parseId(req.params.id);
  if (id === null) {
    return res.status(400).json({ message: "ID must be a positive whole number." });
  }

  try {
    const result = await query(
      "DELETE FROM records WHERE id = ? RETURNING id",
      [id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Record not found." });
    }
    return res.status(200).json({ message: "Record deleted." });
  } catch (error) {
    return next(error);
  }
});

module.exports = router;
