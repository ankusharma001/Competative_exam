export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const input = String(text || "").replace(/^\uFEFF/, "");

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (input[i + 1] === "\n") {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

export function parseMcqCsv(text) {
  const rows = parseCsv(text);
  if (rows.length < 2) {
    return { validRows: [], errors: ["CSV must include a header row and at least one question row."] };
  }

  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const colIndex = (name) => headers.indexOf(name);

  const qIdx = colIndex("question");
  const correctIdx = colIndex("correct_index");
  if (qIdx === -1 || correctIdx === -1) {
    return {
      validRows: [],
      errors: ["CSV header must include 'question' and 'correct_index' columns."]
    };
  }

  const optionCols = ["option_a", "option_b", "option_c", "option_d", "option_e", "option_f"]
    .map((name) => colIndex(name))
    .filter((idx) => idx !== -1);
  const optionsJsonIdx = colIndex("options");

  if (optionCols.length < 2 && optionsJsonIdx === -1) {
    return {
      validRows: [],
      errors: ["CSV must include at least 'option_a' and 'option_b' columns, or an 'options' JSON array column."]
    };
  }

  const expIdx = colIndex("explanation");
  const sortIdx = colIndex("sort_order");
  const pubIdx = colIndex("is_published");

  const validRows = [];
  const errors = [];

  for (let r = 1; r < rows.length; r += 1) {
    const cells = rows[r];
    const rowNum = r + 1;
    const question = (cells[qIdx] || "").trim();
    if (!question) {
      errors.push(`Row ${rowNum}: Missing question text.`);
      continue;
    }

    let options = [];
    if (optionsJsonIdx !== -1 && (cells[optionsJsonIdx] || "").trim()) {
      try {
        const parsed = JSON.parse(cells[optionsJsonIdx]);
        if (Array.isArray(parsed)) {
          options = parsed.map((o) => String(o).trim()).filter(Boolean);
        }
      } catch {
        errors.push(`Row ${rowNum}: Invalid JSON in 'options' column.`);
        continue;
      }
    } else {
      options = optionCols.map((idx) => (cells[idx] || "").trim()).filter(Boolean);
    }

    if (options.length < 2) {
      errors.push(`Row ${rowNum}: At least 2 non-empty options are required.`);
      continue;
    }

    const rawCorrect = (cells[correctIdx] || "").trim();
    const correctIndex = Number.parseInt(rawCorrect, 10);
    if (!Number.isInteger(correctIndex) || String(correctIndex) !== rawCorrect || correctIndex < 0 || correctIndex >= options.length) {
      errors.push(`Row ${rowNum}: 'correct_index' must be an integer between 0 and ${options.length - 1}.`);
      continue;
    }

    const explanation = expIdx !== -1 ? (cells[expIdx] || "").trim() : "";
    const sortOrder = sortIdx !== -1 && (cells[sortIdx] || "").trim() !== "" ? Number.parseInt(cells[sortIdx], 10) || 0 : r;
    const rawPub = pubIdx !== -1 ? (cells[pubIdx] || "").trim().toLowerCase() : "true";
    const isPublished = rawPub !== "false" && rawPub !== "0" && rawPub !== "no";

    validRows.push({
      question,
      options,
      correct_index: correctIndex,
      explanation: explanation || null,
      sort_order: sortOrder,
      is_published: isPublished
    });
  }

  return { validRows, errors };
}

export const SAMPLE_MCQ_CSV = [
  "question,option_a,option_b,option_c,option_d,correct_index,explanation,sort_order,is_published",
  '"What is the SI unit of force?","Joule","Newton","Watt","Pascal",1,"Force is measured in Newtons (kg·m/s²).",1,true',
  '"Which Article of the Indian Constitution deals with Equality before Law?","Article 14","Article 19","Article 21","Article 32",0,"Article 14 guarantees equality before the law.",2,true'
].join("\n");
